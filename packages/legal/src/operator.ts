import type { LegalLocale } from "./versions";

type Localized = Record<LegalLocale, string>;

/**
 * 원문의 자리표시자(`{{이름}}`)에 들어가는 운영자 정보. 공개 문서의 원문은 contact만 쓰고, 나머지는 앱 이용약관 끝에만 붙는 `terms-operator` 원문이 쓴다. 언어마다 표기가 다른 값은 언어별로 둔다.
 * 주소는 도로명과 건물번호까지만 쓰고 상세주소와 우편번호는 쓰지 않는다.
 */
export const OPERATOR = {
  tradeName: { ko: "싱크런 랩스", en: "SyncRun Labs", ja: "SyncRun Labs" },
  businessNumber: "656-09-03142",
  representative: { ko: "이창목", en: "Changmok Lee", ja: "Changmok Lee" },
  address: {
    ko: "경상북도 경산시 대학로8길 32",
    en: "32 Daehak-ro 8-gil, Gyeongsan-si, Gyeongsangbuk-do, Republic of Korea",
    ja: "大韓民国 慶尚北道 慶山市 大学路8キル 32",
  },
  /** 통신판매업 신고. 간이과세자는 신고가 면제된다. 일반과세자로 바뀌면 신고하고 번호를 넣는다 */
  mailOrderReport: { ko: "간이과세자로 신고 면제", en: "Exempt as a simplified taxpayer", ja: "簡易課税者のため申告免除" },
  contact: "contact@fumineko.com",
} as const satisfies Record<string, string | Localized>;

export type OperatorField = keyof typeof OPERATOR;

/** 그 언어로 쓴 운영자 정보 */
export function operatorValue(field: OperatorField, locale: LegalLocale): string {
  const value = OPERATOR[field];
  return typeof value === "string" ? value : value[locale];
}
