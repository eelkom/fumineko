/** 글 안의 조각: 그냥 글, 굵은 글, 링크 */
export type LegalInline = { kind: "text"; text: string } | { kind: "strong"; text: string } | { kind: "link"; text: string; href: string };

/** 원문이 쓰는 블록. 제목, 문단, 목록(번호 있음, 없음), 표만 쓴다 */
export type LegalBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; content: LegalInline[] }
  | { kind: "list"; ordered: boolean; items: LegalInline[][] }
  | { kind: "table"; head: LegalInline[][]; rows: LegalInline[][][] };

const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function parseInline(text: string): LegalInline[] {
  const out: LegalInline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: "strong", text: m[1] });
    else out.push({ kind: "link", text: m[2] ?? "", href: m[3] ?? "" });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => parseInline(c.trim()));

const ORDERED = /^\d+\.\s+/;
const BULLET = /^-\s+/;

/**
 * 원문 마크다운을 블록으로 나눈다. 원문이 쓰는 작은 부분만 읽는다(제목, 문단, 목록, 표, 굵은 글, 링크).
 * 플랫폼에 묶이지 않아 웹과 앱이 같은 결과로 그린다.
 */
export function parseLegal(markdown: string): LegalBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", content: parseInline(paragraph.join(" ")) });
    paragraph = [];
  };
  let i = 0;
  while (i < lines.length) {
    const line = (lines[i] ?? "").trim();
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (line === "") {
      flush();
      i++;
    } else if (heading) {
      flush();
      blocks.push({ kind: "heading", level: (heading[1] ?? "#").length as 1 | 2 | 3, text: heading[2] ?? "" });
      i++;
    } else if (line.startsWith("|")) {
      flush();
      const rows: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) rows.push((lines[i++] ?? "").trim());
      const [head = "", , ...body] = rows;
      blocks.push({ kind: "table", head: cells(head), rows: body.map(cells) });
    } else if (ORDERED.test(line) || BULLET.test(line)) {
      flush();
      const ordered = ORDERED.test(line);
      const marker = ordered ? ORDERED : BULLET;
      const items: LegalInline[][] = [];
      while (i < lines.length && marker.test((lines[i] ?? "").trim())) items.push(parseInline((lines[i++] ?? "").trim().replace(marker, "")));
      blocks.push({ kind: "list", ordered, items });
    } else {
      paragraph.push(line);
      i++;
    }
  }
  flush();
  return blocks;
}
