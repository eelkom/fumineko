import { test } from "node:test";
import assert from "node:assert/strict";
import { checkReviewColumn, isDocsOnly, unresolvedVerdict } from "./pr-body.mjs";

const body = (table, extra = "") =>
  ["## 한눈에", "", "- 바뀌는 것", "", "## 수용 기준", "", "<!-- 안내 -->", "", ...table, "", "## 배포 유형", "", extra].join("\n");
const header = ["| AC | 충족 | 근거 | 독립 리뷰 |", "| --- | --- | --- | --- |"];

test("AC-6 문서만 바뀐 PR은 md 파일, docs, 이슈 양식만 바뀐 경우다", () => {
  assert.equal(isDocsOnly(["AGENTS.md", "docs/tech/adr/0001.md", "docs/img/flow.png", ".github/ISSUE_TEMPLATE/task.yml"]), true);
  assert.equal(isDocsOnly(["README.md", "scripts/pr-body.mjs"]), false);
  assert.equal(isDocsOnly([".github/workflows/ci.yml"]), false);
  assert.equal(isDocsOnly(["apps/prototype/index.html"]), false);
});

test("AC-6 독립 리뷰 칸이 모두 채워지면 통과한다", () => {
  assert.deepEqual(checkReviewColumn(body([...header, "| AC-1 x | 예 | 테스트 | 충족 |", "| AC-2 y | 예 | a \\| b | 해당 없음 |"])), []);
  assert.deepEqual(checkReviewColumn(body([...header, "| AC-1 | 예 | 근거 | 충족 |"]).replace(/\n/g, "\r\n")), []);
});

test("AC-6 칸이 비었거나 열이 없거나 표가 없으면 실패한다", () => {
  assert.deepEqual(checkReviewColumn(body([...header, "| AC-1 x | 예 | 근거 | 충족 |", "| AC-2 y | 예 | 근거 |  |"])), ['AC-2 y: "독립 리뷰" 칸이 비어 있다']);
  assert.deepEqual(checkReviewColumn(body([...header, "| AC-1 | 예 | 근거 |"])), ['AC-1: "독립 리뷰" 칸이 비어 있다']);
  assert.match(checkReviewColumn(body(["| AC | 충족 | 근거 |", "| --- | --- | --- |", "| AC-1 | 예 | x |"]))[0], /열이 없다/);
  assert.match(checkReviewColumn(body(header))[0], /행이 없다/);
  assert.match(checkReviewColumn(body(["표 대신 문장"]))[0], /표가 없다/);
  assert.match(checkReviewColumn("## 한눈에\n")[0], /절이 없다/);
  assert.match(checkReviewColumn(undefined)[0], /절이 없다/);
});

test("AC-6 템플릿을 채우지 않은 본문은 실패한다", () => {
  const template = ["## 수용 기준", "", "<!--", "| AC | 충족 | 근거 | 독립 리뷰 |", "-->", "", ...header, "| AC-1 |  |  |  |", ""].join("\n");
  assert.deepEqual(checkReviewColumn(template), ['AC-1: "독립 리뷰" 칸이 비어 있다']);
});

test("AC-6 주석과 코드 블록 속 표는 세지 않는다", () => {
  const fenced = ["```md", ...header, "| AC-1 | 예 | x | 충족 |", "```"];
  assert.match(checkReviewColumn(body(fenced))[0], /표가 없다/);
  const tilde = ["~~~", ...header, "| AC-1 | 예 | x | 충족 |", "~~~"];
  assert.match(checkReviewColumn(body(tilde))[0], /표가 없다/);
  const indented = ["  ```", ...header, "| AC-1 | 예 | x | 충족 |", "  ```", ...header, "| AC-1 | 예 | x |  |"];
  assert.deepEqual(checkReviewColumn(body(indented)), ['AC-1: "독립 리뷰" 칸이 비어 있다']);
  const commented = ["<!--", ...header, "| AC-1 | 예 | x | 충족 |", "-->"];
  assert.match(checkReviewColumn(body(commented))[0], /표가 없다/);
});

test("AC-1 최종 판정이 미충족, 근거 없음, 실행 안 함이면 어느 AC인지 알리고 실패한다", () => {
  const rows = ["| AC-1 x | 예 | 근거 | 미충족 |", "| AC-2 | 예 | 근거 | 근거 없음(리뷰어는 E2E 미실행). 근거 칸에 둠 |", "| AC-3 | 예 | 근거 | 실행 안 함 |", "| AC-4 | 예 | 근거 | 충족 → 미충족: 다시 보니 빠짐 |"];
  const errors = checkReviewColumn(body([...header, ...rows]));
  assert.equal(errors.length, 4);
  assert.match(errors[0], /^AC-1 x: .*"미충족"/);
  assert.match(errors[1], /^AC-2: .*"근거 없음"/);
  assert.match(errors[2], /^AC-3: .*"실행 안 함"/);
  assert.match(errors[3], /^AC-4: .*"미충족"/);
  assert.equal(unresolvedVerdict("근거없음"), "근거 없음");
  assert.equal(unresolvedVerdict("실행안함"), "실행 안 함");
  assert.equal(unresolvedVerdict("일부 근거 없음"), "근거 없음");
});

test("AC-2 이전 지적을 고쳐 최종 판정이 충족이거나 범위 밖이면 통과한다", () => {
  const cells = [
    "미충족 → 고침: 테스트를 더함",
    "미충족 → 고침: 근거 없음이던 경로를 테스트로 채움",
    "근거 없음(코드상 충족) -> 테스트 추가로 고침",
    "충족(단위 테스트 없음 지적 → 더함)",
    "부분 충족(위 세 경로 근거 없음) → 고침",
    "근거 있음(리뷰는 E2E 미실행, 지적 반영)",
    "범위 밖",
    "일부 충족, 나머지 범위 밖",
    "해당 없음",
  ];
  for (const cell of cells) assert.equal(unresolvedVerdict(cell), undefined, cell);
  const rows = cells.map((cell, i) => `| AC-${i + 1} | 예 | 근거 | ${cell} |`);
  assert.deepEqual(checkReviewColumn(body([...header, ...rows])), []);
});
