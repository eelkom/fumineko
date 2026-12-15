/**
 * 번들러(웹 빌드, Vitest)가 읽는 입구. JSON에 import 속성을 두지 않는다. 웹 빌드는 이 JSON을 빌드 때 미리 컴파일하고,
 * 속성이 있으면 그 결과를 JSON으로 다시 읽으려다 실패한다. Node에서 바로 읽을 때는 `@fumineko/i18n/node`를 쓴다.
 * 그래서 웹 빌드 안에서 `messages`의 값은 문자열이 아닐 수 있다. 화면과 서버 코드는 값을 직접 쓰지 않고 번역 함수(useTranslations, getTranslations, createTranslator)를 거친다.
 */
import en from "../messages/en.json";
import ja from "../messages/ja.json";
import ko from "../messages/ko.json";
import type { Locale } from "./locales";

export { DEFAULT_LOCALE, isLocale, LOCALE_NAMES, LOCALES, withoutBreakMarks, type Locale } from "./locales";

/** 문구는 ICU 메시지 형식이다. 한국어가 키의 기준이고, 다른 언어는 같은 키를 모두 가진다. */
export type Messages = typeof ko;
export const messages: Record<Locale, Messages> = { ko, en, ja };
