import en from "../messages/en.json" with { type: "json" };
import ja from "../messages/ja.json" with { type: "json" };
import ko from "../messages/ko.json" with { type: "json" };
import type { Locale } from "./locales";

export { DEFAULT_LOCALE, isLocale, LOCALE_NAMES, LOCALES, type Locale } from "./locales";

/** 문구는 ICU 메시지 형식이다. 한국어가 키의 기준이고, 다른 언어는 같은 키를 모두 가진다. */
export type Messages = typeof ko;
export const messages: Record<Locale, Messages> = { ko, en, ja };
