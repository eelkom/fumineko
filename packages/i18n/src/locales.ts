/** 언어 목록과 이름. 문구(messages)를 함께 불러오지 않아 브라우저 번들이 가볍게 가져다 쓴다 */
export const LOCALES = ["ko", "en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ko";

/** 언어 메뉴에 쓰는 이름. 그 언어를 읽는 사람이 찾도록 각 언어로 쓰고 번역하지 않는다 */
export const LOCALE_NAMES: Record<Locale, string> = { ko: "한국어", en: "English", ja: "日本語" };

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);
