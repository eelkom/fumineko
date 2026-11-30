import type { LegalLocale } from "./versions";

/**
 * 원문의 자리표시자(`{{이름}}`)에 들어가는 운영자 정보.
 * TODO(운영자): 개인사업자 등록 뒤 상호, 사업자등록번호, 대표자(개인정보 보호책임자) 이름을 넣는다. null인 동안 원문에는 "등록 뒤 적는다"는 문장이 들어간다.
 */
export const OPERATOR = {
  tradeName: null,
  businessNumber: null,
  representative: null,
  contact: "contact@fumineko.com",
} as const satisfies Record<string, string | null>;

export type OperatorField = keyof typeof OPERATOR;

/** 아직 정하지 않은 운영자 정보 자리에 들어가는 문장 */
export const OPERATOR_PENDING: Record<LegalLocale, string> = {
  ko: "사업자 등록 뒤 적습니다",
  en: "to be added after business registration",
  ja: "事業者登録後に記載します",
};
