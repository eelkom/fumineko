import { describe, expect, it } from "vitest";
import { LEGAL_SOURCES } from "../generated/sources";
import { LEGAL_DOCS, LEGAL_LOCALES, LEGAL_VERSIONS, OPERATOR, legalMarkdown, parseLegal } from "../src";

const all = LEGAL_DOCS.flatMap((doc) => LEGAL_LOCALES.map((locale) => [doc, locale] as const));
const headings = (markdown: string) => parseLegal(markdown).filter((b) => b.kind === "heading");

describe("원문", () => {
  it.each(all)("AC-1 %s의 %s 원문이 있다", (doc, locale) => {
    expect(LEGAL_SOURCES[doc][locale].trim()).not.toBe("");
  });

  it.each(LEGAL_DOCS)("AC-1 %s는 판과 시행일이 상수 하나에 있다", (doc) => {
    expect(LEGAL_VERSIONS[doc].version).toMatch(/^\d+\.\d+$/);
    expect(LEGAL_VERSIONS[doc].effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(all)("AC-2 %s의 %s는 자리표시자를 모두 채운다", (doc, locale) => {
    expect(legalMarkdown(doc, locale)).not.toMatch(/\{\{|\}\}/);
  });

  it("AC-2 상호와 사업자등록번호는 등록 전이라 비어 있고, 문의 메일은 contact@fumineko.com이다", () => {
    expect(OPERATOR.tradeName).toBeNull();
    expect(OPERATOR.businessNumber).toBeNull();
    expect(OPERATOR.contact).toBe("contact@fumineko.com");
    expect(legalMarkdown("terms", "ko")).toContain("사업자 등록 뒤 적습니다");
    for (const doc of LEGAL_DOCS) expect(legalMarkdown(doc, "ko")).toContain("contact@fumineko.com");
  });

  it.each(LEGAL_DOCS)("AC-1 %s의 번역은 정본과 같은 제목 구조다", (doc) => {
    const base = headings(LEGAL_SOURCES[doc].ko).map((h) => h.kind === "heading" && h.level);
    for (const locale of LEGAL_LOCALES) expect(headings(LEGAL_SOURCES[doc][locale]).map((h) => h.kind === "heading" && h.level), locale).toEqual(base);
  });

  it("AC-9 원문에 대시와 가운뎃점을 쓰지 않는다", () => {
    expect(JSON.stringify(LEGAL_SOURCES)).not.toMatch(/[–—·]/);
  });
});

describe("parseLegal", () => {
  it("제목, 문단, 번호 목록, 점 목록, 표, 굵은 글과 링크를 나눈다", () => {
    const blocks = parseLegal("# 제목\n\n첫 줄\n이어진 줄 **굵게** [링크](/privacy)\n\n1. 하나\n2. 둘\n\n- 점\n\n| 가 | 나 |\n| --- | --- |\n| 1 | 2 |\n");
    expect(blocks).toEqual([
      { kind: "heading", level: 1, text: "제목" },
      {
        kind: "paragraph",
        content: [
          { kind: "text", text: "첫 줄 이어진 줄 " },
          { kind: "strong", text: "굵게" },
          { kind: "text", text: " " },
          { kind: "link", text: "링크", href: "/privacy" },
        ],
      },
      { kind: "list", ordered: true, items: [[{ kind: "text", text: "하나" }], [{ kind: "text", text: "둘" }]] },
      { kind: "list", ordered: false, items: [[{ kind: "text", text: "점" }]] },
      { kind: "table", head: [[{ kind: "text", text: "가" }], [{ kind: "text", text: "나" }]], rows: [[[{ kind: "text", text: "1" }], [{ kind: "text", text: "2" }]]] },
    ]);
  });
});
