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
    for (const doc of LEGAL_DOCS) expect(legalMarkdown(doc, "ko")).toContain("[contact@fumineko.com](mailto:contact@fumineko.com)");
  });

  it.each(LEGAL_DOCS)("AC-1 %s의 번역은 정본과 같은 제목 구조다", (doc) => {
    const base = headings(LEGAL_SOURCES[doc].ko).map((h) => h.kind === "heading" && h.level);
    for (const locale of LEGAL_LOCALES) expect(headings(LEGAL_SOURCES[doc][locale]).map((h) => h.kind === "heading" && h.level), locale).toEqual(base);
  });

  it("AC-3 처리방침이 법이 정한 항목을 모두 담는다", () => {
    const titles = headings(LEGAL_SOURCES.privacy.ko).map((h) => (h.kind === "heading" ? h.text : "")).join("\n");
    const required = ["목적", "항목", "보유 기간", "파기", "제3자 제공", "위탁", "국외 이전", "권리", "만 14세 미만", "안전성 확보", "자동 수집", "보호책임자", "변경"];
    for (const word of required) expect(titles, word).toContain(word);
    // 위탁과 국외 이전 표는 이전 항목, 국가, 보관 위치, 보유 기간을 칸으로 가진다
    const transfer = parseLegal(LEGAL_SOURCES.privacy.ko).find((b) => b.kind === "table" && JSON.stringify(b.head).includes("처리를 맡은 곳"));
    expect(JSON.stringify(transfer?.kind === "table" && transfer.head)).toMatch(/처리를 맡은 곳\(국가\).*이전 항목.*보관 위치.*보유 기간/);
    // 국외 이전의 시기와 방법, 근거, 거부 방법과 효과, 파기 절차, 열람 청구를 받는 곳
    for (const phrase of ["이전 시기와 방법", "제28조의8", "거부 방법과 그 효과", "파기 절차", "열람 청구"]) expect(LEGAL_SOURCES.privacy.ko, phrase).toContain(phrase);
    for (const vendor of ["Supabase", "Vercel", "PostHog", "Sentry", "Google", "Cloudflare"]) expect(LEGAL_SOURCES.privacy.ko, vendor).toContain(vendor);
  });

  it.each(["terms", "privacy"] as const)("AC-1 %s의 부칙에 판과 시행일이 상수에서 채워진다", (doc) => {
    expect(legalMarkdown(doc, "ko")).toContain("| 1.0 | 2026-12-01 | 처음 만듦 |");
    expect(legalMarkdown(doc, "en")).toContain("| 1.0 | 2026-12-01 | First version |");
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
