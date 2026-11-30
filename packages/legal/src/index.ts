import { LEGAL_SOURCES } from "../generated/sources";
import { OPERATOR, OPERATOR_PENDING, type OperatorField } from "./operator";
import { LEGAL_VERSIONS, type LegalDoc, type LegalLocale } from "./versions";

export * from "./markdown";
export * from "./operator";
export * from "./versions";

/**
 * 원문의 자리표시자를 채운 마크다운. 운영자 정보 중 정하지 않은 자리는 "등록 뒤 적는다"는 문장이 되고,
 * 부칙의 판과 시행일(`{{version}}`, `{{effectiveDate}}`)은 `LEGAL_VERSIONS`에서 온다.
 */
export function legalMarkdown(doc: LegalDoc, locale: LegalLocale): string {
  const { version, effectiveDate } = LEGAL_VERSIONS[doc];
  return LEGAL_SOURCES[doc][locale].replace(/\{\{(\w+)\}\}/g, (whole, name: string) => {
    if (name === "version") return version;
    if (name === "effectiveDate") return effectiveDate;
    if (!(name in OPERATOR)) return whole;
    // 문의 메일은 눌러서 바로 쓸 수 있게 링크로 넣는다
    if (name === "contact") return `[${OPERATOR.contact}](mailto:${OPERATOR.contact})`;
    return OPERATOR[name as OperatorField] ?? OPERATOR_PENDING[locale];
  });
}
