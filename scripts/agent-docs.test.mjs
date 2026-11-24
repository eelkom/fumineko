import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAgentDocs, checkIndex } from "./agent-docs.mjs";

const check = (tree) => checkAgentDocs(Object.keys(tree), (file) => tree[file]);
const root = (...routes) =>
  ["# 규칙", "", "## 작업별 문서 라우팅", "", "| 영역 | 먼저 읽을 것 |", "| --- | --- |", ...routes.map((r) => `| 앱 | \`${r}\` |`), "", "## 함정", ""].join("\n");

test("AC-1 AGENTS.md마다 그것을 불러오는 CLAUDE.md가 있으면 통과한다", () => {
  assert.deepEqual(
    check({
      "AGENTS.md": root("apps/web/AGENTS.md"),
      "CLAUDE.md": "@AGENTS.md\n",
      "apps/web/AGENTS.md": "# 웹 규칙",
      "apps/web/CLAUDE.md": "@AGENTS.md\n\nClaude 전용 메모\n",
      "apps/web/README.md": "",
      ".claude/skills/vercel-react-best-practices/AGENTS.md": "# 받아 온 원본",
    }),
    [],
  );
});

test("AC-1 CLAUDE.md 없는 AGENTS.md는 막는다", () => {
  const errors = check({ "AGENTS.md": root("apps/mobile/AGENTS.md"), "CLAUDE.md": "@AGENTS.md", "apps/mobile/AGENTS.md": "" });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^apps\/mobile\/AGENTS\.md: .*apps\/mobile\/CLAUDE\.md/);
});

test("AC-1 AGENTS.md를 불러오지 않는 CLAUDE.md는 막는다", () => {
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "규칙을 여기 직접 쓴다" }).length, 1);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "@../AGENTS.md" }).length, 1);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "`@AGENTS.md`를 본다" }).length, 1);
});

test("AC-1 AGENTS.md 없는 CLAUDE.md는 막는다", () => {
  const errors = check({ "AGENTS.md": "", "CLAUDE.md": "@AGENTS.md", "apps/server/CLAUDE.md": "서버 규칙" });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^apps\/server\/CLAUDE\.md: /);
});

test("AC-4 하위 AGENTS.md가 루트 라우팅 표에 없으면 막는다", () => {
  const pair = { "CLAUDE.md": "@AGENTS.md", "apps/web/AGENTS.md": "", "apps/web/CLAUDE.md": "@AGENTS.md" };
  assert.deepEqual(check({ ...pair, "AGENTS.md": root("apps/web/AGENTS.md") }), []);
  const missing = check({ ...pair, "AGENTS.md": root("packages/domain") });
  assert.equal(missing.length, 1);
  assert.match(missing[0], /^apps\/web\/AGENTS\.md: .*라우팅/);
});

test("AC-4 라우팅 표 밖에 적힌 경로나 코드 블록 속 표는 세지 않는다", () => {
  const pair = { "CLAUDE.md": "@AGENTS.md", "apps/web/AGENTS.md": "", "apps/web/CLAUDE.md": "@AGENTS.md" };
  const afterSection = `${root()}\n웹은 \`apps/web/AGENTS.md\`를 본다\n`;
  assert.equal(check({ ...pair, "AGENTS.md": afterSection }).length, 1);
  const paragraphInSection = root().replace("| --- | --- |", "| --- | --- |\n\n웹은 `apps/web/AGENTS.md`를 본다\n");
  assert.equal(check({ ...pair, "AGENTS.md": paragraphInSection }).length, 1);
  const fencedTable = "```md\n## 작업별 문서 라우팅\n| 앱 | `apps/web/AGENTS.md` |\n```\n";
  assert.equal(check({ ...pair, "AGENTS.md": fencedTable }).length, 1);
  assert.equal(check({ ...pair, "AGENTS.md": "# 규칙\n\`apps/web/AGENTS.md\`\n" }).length, 1);
});

test("BOM으로 시작해도 불러오는 줄을 읽고, 코드 블록 안의 줄은 세지 않는다", () => {
  assert.deepEqual(check({ "AGENTS.md": "", "CLAUDE.md": "\uFEFF@AGENTS.md\r\n" }), []);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "예시\n\n```md\n@AGENTS.md\n```\n" }).length, 1);
});

test("이 저장소의 규칙 파일은 짝이 맞다", () => {
  assert.deepEqual(checkIndex(), []);
});
