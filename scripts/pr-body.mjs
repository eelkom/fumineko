// 문서만 바뀐 PR은 독립 리뷰 칸을 검사하지 않는다.
const DOCS_ONLY = [/\.md$/, /^docs\//, /^\.github\/ISSUE_TEMPLATE\//];
const COMMENT = /<!--[\s\S]*?-->/g;
// 들여쓰기 세 칸까지의 ``` 또는 ~~~ 코드 블록
const CODE_FENCE = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\n]*$/gm;
const SECTION = /^## 수용 기준[ \t]*$/m;
const COLUMN = "독립 리뷰";

export const isDocsOnly = (files) => files.every((file) => DOCS_ONLY.some((pattern) => pattern.test(file)));

/** 표 한 줄을 칸으로 나눈다. `\|`는 칸 구분이 아니다. */
const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());

const isSeparator = (row) => row.every((cell) => /^:?-+:?$/.test(cell));

// 리뷰가 고치기 전 판정을 남기고 "→ 고침"으로 이어 쓰므로 마지막 단계의 첫머리만 최종 판정이다.
// 띄어쓰기는 무시하고, "일부 근거 없음"처럼 앞에 붙은 범위 말은 건너뛴다.
const UNRESOLVED = ["미충족", "근거 없음", "실행 안 함"];
const SCOPE = /^(일부|부분)/;
const STEP = /→|->/;
const PAREN = /\([^()]*\)/g;

/** 칸에서 괄호 속 설명을 빼고 마지막 단계의 첫머리를 읽어 남은 미해결 판정을 돌려준다. */
export function unresolvedVerdict(cell) {
  let text = cell;
  for (let before = ""; before !== text; ) [before, text] = [text, text.replace(PAREN, "")];
  const last = text.split(STEP).at(-1).replace(/\s/g, "").replace(SCOPE, "");
  return UNRESOLVED.find((word) => last.startsWith(word.replace(/\s/g, "")));
}

/** PR 본문 "수용 기준" 표의 "독립 리뷰" 열이 모두 채워졌고 최종 판정에 미해결이 없는지 본다. 어긴 곳마다 한 줄을 돌려준다. */
export function checkReviewColumn(body) {
  const text = (body ?? "").replace(/\r\n/g, "\n").replace(COMMENT, "").replace(CODE_FENCE, "");
  const start = text.search(SECTION);
  if (start < 0) return ['본문에 "## 수용 기준" 절이 없다'];
  const rest = text.slice(start).replace(/^.*\n?/, "");
  const end = rest.search(/^## /m);
  const lines = (end < 0 ? rest : rest.slice(0, end)).split("\n");
  const first = lines.findIndex((line) => line.trim().startsWith("|"));
  if (first < 0) return ['"수용 기준" 절에 표가 없다'];
  const table = [];
  for (const line of lines.slice(first)) {
    if (!line.trim().startsWith("|")) break;
    table.push(cells(line));
  }
  const column = table[0].indexOf(COLUMN);
  if (column < 0) return [`"수용 기준" 표에 "${COLUMN}" 열이 없다`];
  const rows = table.slice(1).filter((row) => !isSeparator(row));
  if (rows.length === 0) return ['"수용 기준" 표에 AC 행이 없다'];
  return rows.flatMap((row) => {
    const name = row[0] || "이름 없는 행";
    if (!row[column]) return [`${name}: "${COLUMN}" 칸이 비어 있다`];
    const verdict = unresolvedVerdict(row[column]);
    return verdict ? [`${name}: "${COLUMN}" 최종 판정이 "${verdict}"다. 고친 뒤 "→ 고침"처럼 이어 적는다`] : [];
  });
}
