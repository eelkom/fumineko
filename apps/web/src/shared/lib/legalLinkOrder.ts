import type { LegalDoc } from "@fumineko/legal/versions";

/** 문서마다 링크 이름(`legal` 문구 키). 약관 페이지 아래 링크도 이것을 쓴다 */
export const LEGAL_LINK_LABEL = { privacy: "privacy", terms: "terms", "account-delete": "accountDelete" } as const satisfies Record<LegalDoc, string>;

/** 링크를 늘어놓는 순서. 첫 화면은 앞의 둘, 후미 탭은 셋 모두 */
export const LEGAL_LINK_ORDER = ["privacy", "terms", "account-delete"] as const satisfies readonly LegalDoc[];
