/** 공개하는 문서. 웹 주소는 `/[lang]/terms`, `/[lang]/privacy`, `/[lang]/account/delete`, `/[lang]/tokushoho`(일본 특정상거래법 표기)다. 브라우저 코드는 원문 묶음을 싣지 않도록 `@fumineko/legal/versions`만 가져온다 */
export const LEGAL_DOCS = ["terms", "privacy", "account-delete", "tokushoho"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

/** 한국어가 정본이고 나머지는 번역이다 */
export const LEGAL_LOCALES = ["ko", "en", "ja"] as const;
export type LegalLocale = (typeof LEGAL_LOCALES)[number];
export const CANONICAL_LOCALE: LegalLocale = "ko";

/**
 * 문서마다 판과 시행일. 원문을 고치면 판을 올리고 시행일을 정한다.
 * 동의 기록에는 약관과 처리방침의 판이 함께 남는다. 판이 바뀌어도 다시 동의를 받지 않는다.
 */
export const LEGAL_VERSIONS = {
  terms: { version: "1.0", effectiveDate: "2026-12-01" },
  privacy: { version: "1.0", effectiveDate: "2026-12-01" },
  "account-delete": { version: "1.0", effectiveDate: "2026-12-01" },
  tokushoho: { version: "1.0", effectiveDate: "2026-12-16" },
} as const satisfies Record<LegalDoc, { version: string; effectiveDate: string }>;

/** 문서마다 웹 주소(언어를 뺀 경로). 웹 페이지와 앱의 링크가 함께 쓴다 */
export const LEGAL_PATHS = {
  terms: "/terms",
  privacy: "/privacy",
  "account-delete": "/account/delete",
  tokushoho: "/tokushoho",
} as const satisfies Record<LegalDoc, string>;
