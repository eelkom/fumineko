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

/** PR 본문 "수용 기준" 표의 "독립 리뷰" 열이 모두 채워졌는지 본다. 어긴 곳마다 한 줄을 돌려준다. */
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
  return rows.filter((row) => !row[column]).map((row) => `${row[0] || "이름 없는 행"}: "${COLUMN}" 칸이 비어 있다`);
}
