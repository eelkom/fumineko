import { LEGAL_SOURCES } from "../generated/sources";
import { OPERATOR, operatorValue, type OperatorField } from "./operator";
import { LEGAL_VERSIONS, type LegalDoc, type LegalLocale } from "./versions";

export * from "./markdown";
export * from "./operator";
export * from "./versions";

/**
 * 원문의 자리표시자를 채운 마크다운. 운영자 정보는 그 언어 표기로 들어가고,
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
    return operatorValue(name as OperatorField, locale);
  });
}
