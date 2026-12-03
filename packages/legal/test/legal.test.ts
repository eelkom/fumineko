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

  it("AC-2 운영자는 싱크런 랩스이고, 문의 메일은 contact@fumineko.com이다", () => {
    expect(OPERATOR.tradeName.ko).toBe("싱크런 랩스");
    expect(OPERATOR.businessNumber).toBe("656-09-03142");
    expect(OPERATOR.contact).toBe("contact@fumineko.com");
    const terms = legalMarkdown("terms", "ko");
    const businessRows = [
      "| 상호 | 싱크런 랩스 |",
      "| 대표자 | 이창목 |",
      "| 사업자등록번호 | 656-09-03142 |",
      "| 주소 | 경상북도 경산시 대학로8길 32 |",
      "| 통신판매업 신고 | 간이과세자로서",
    ];
    for (const row of businessRows) expect(terms).toContain(row);
    expect(legalMarkdown("terms", "en")).toContain("| Trade name | SyncRun Labs |");
    expect(legalMarkdown("privacy", "ko")).toContain("| 보호책임자 | 이창목 (운영자) |");
    // 등록 전에 쓰던 빈자리 문장이 어느 문서에도 남지 않는다
    for (const [doc, locale] of all) {
      expect(legalMarkdown(doc, locale)).not.toMatch(/사업자 등록 뒤|after business registration|事業者登録後/);
    }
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

  it("AC-1 처리방침의 부칙에 판과 시행일이 상수에서 채워진다", () => {
    expect(legalMarkdown("privacy", "ko")).toContain("| 1.0 | 2026-12-01 | 처음 만듦 |");
    expect(legalMarkdown("privacy", "en")).toContain("| 1.0 | 2026-12-01 | First version |");
  });

  it("AC-8 처리방침과 회원탈퇴 안내는 1.1이고, 부칙에 1.0과 1.1이 함께 있다", () => {
    expect(LEGAL_VERSIONS.privacy).toEqual({ version: "1.1", effectiveDate: "2026-12-03" });
    expect(LEGAL_VERSIONS["account-delete"]).toEqual({ version: "1.1", effectiveDate: "2026-12-03" });
    const privacy = legalMarkdown("privacy", "ko");
    expect(privacy).toContain("| 1.0 | 2026-12-01 | 처음 만듦 |");
    expect(privacy).toContain("| 1.1 | 2026-12-03 | 하루 한 번 만드는 암호화된 백업과 그 보관 기간, 처리를 맡은 곳(Cloudflare R2, GitHub)을 더함 |");
    expect(legalMarkdown("privacy", "en")).toContain("| 1.1 | 2026-12-03 | Added the encrypted daily backup");
    expect(legalMarkdown("privacy", "ja")).toContain("| 1.1 | 2026-12-03 | 1日1回作る暗号化したバックアップ");
  });

  it("AC-8 처리방침이 백업을 맡은 곳과 보관 기간을 위탁 표에 밝힌다", () => {
    const rows = {
      ko: ["| Cloudflare, Inc.(미국) | 암호화한 백업 보관(Cloudflare R2) | 로그인 정보, 동기화한 기록, 동의 기록 | 아시아 태평양 지역 등 | 백업을 만든 날로부터 30일(지나면 하루 안에 삭제) |", "| GitHub, Inc.(미국) | 백업 작업 실행(GitHub Actions) |"],
      en: ["| Cloudflare, Inc. (USA) | Storing encrypted backups (Cloudflare R2) |", "| 30 days from when the backup was made (then deleted within a day) |", "| GitHub, Inc. (USA) | Running the backup job (GitHub Actions) |"],
      ja: ["| Cloudflare, Inc.（米国） | 暗号化したバックアップの保管（Cloudflare R2） |", "| バックアップを作った日から30日（過ぎると1日以内に削除） |", "| GitHub, Inc.（米国） | バックアップ作業の実行（GitHub Actions） |"],
    } as const;
    for (const locale of LEGAL_LOCALES) for (const row of rows[locale]) expect(LEGAL_SOURCES.privacy[locale], locale).toContain(row);
    // 메일 전달은 그대로 Cloudflare가 맡는다
    expect(LEGAL_SOURCES.privacy.ko).toContain("| Cloudflare, Inc.(미국) | 문의 메일 전달 |");
  });

  it("AC-8 계정을 지워도 백업에는 30일 동안 남았다가 지워진다고 처리방침과 회원탈퇴 안내에 적는다", () => {
    const phrases = {
      ko: { privacy: "그 백업을 만든 날로부터 30일이 지나면 늦어도 하루 안에 지워집니다", delete: "백업을 만든 날로부터 30일이 지나면 늦어도 하루 안에 지워집니다" },
      en: { privacy: "deleted within a day once 30 days have passed since that backup was made", delete: "deleted within a day once 30 days have passed since the backup was made" },
      ja: { privacy: "そのバックアップを作った日から30日が過ぎると、遅くとも1日以内に削除されます", delete: "バックアップを作った日から30日が過ぎると、遅くとも1日以内に削除されます" },
    } as const;
    for (const locale of LEGAL_LOCALES) {
      expect(LEGAL_SOURCES.privacy[locale], locale).toContain(phrases[locale].privacy);
      expect(LEGAL_SOURCES["account-delete"][locale], locale).toContain(phrases[locale].delete);
    }
  });

  it("AC-4 약관은 1.1이고 부칙에 1.0과 1.1이 함께 있다", () => {
    const terms = legalMarkdown("terms", "ko");
    expect(terms).toContain("| 1.0 | 2026-12-01 | 처음 만듦 |");
    expect(terms).toContain("| 1.1 | 2026-12-03 | 사업자 정보를 채우고 주소와 통신판매업 신고 면제를 더함 |");
    expect(legalMarkdown("terms", "en")).toContain("| 1.1 | 2026-12-03 |");
    expect(legalMarkdown("terms", "ja")).toContain("| 1.1 | 2026-12-03 |");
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
