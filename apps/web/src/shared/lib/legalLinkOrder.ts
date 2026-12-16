import { LEGAL_PATHS, type LegalDoc } from "@fumineko/legal/versions";

/** 오픈소스 라이선스 페이지(언어를 뺀 경로). 약관 원문 묶음에 들지 않는 웹 페이지라 여기 둔다 */
export const LICENSES_PATH = "/licenses";

/** 약관 쪽 공개 페이지: 약관 원문 문서와 오픈소스 라이선스 */
export type LegalLink = LegalDoc | "licenses";

/** 페이지마다 링크 이름(`legal` 문구 키) */
export const LEGAL_LINK_LABEL = {
  privacy: "privacy",
  terms: "terms",
  "account-delete": "accountDelete",
  tokushoho: "tokushoho",
  licenses: "licenses",
} as const satisfies Record<LegalLink, string>;

/** 페이지마다 웹 주소(언어를 뺀 경로) */
export const LEGAL_LINK_PATH = { ...LEGAL_PATHS, licenses: LICENSES_PATH } as const satisfies Record<LegalLink, string>;

/** 언어가 붙은 페이지 주소. 웹 앱 밖으로 나가는 보통 링크에 쓴다 */
export const legalHref = (lang: string, link: LegalLink) => `/${lang}${LEGAL_LINK_PATH[link]}`;

/** 후미 탭 약관과 정책 묶음의 링크. 회원탈퇴 안내는 계정 칸의 회원탈퇴 가까이에 따로 있다 */
export const POLICY_LINKS = ["terms", "privacy", "licenses"] as const satisfies readonly LegalLink[];

/** 약관 쪽 페이지 아래에 늘어놓는 다른 페이지 링크의 순서. 특정상거래법 표기는 일본어 결제 화면에서만 간다 */
export const LEGAL_PAGE_LINKS = ["terms", "privacy", "account-delete", "licenses"] as const satisfies readonly LegalLink[];
