import { DEFAULT_LOCALE, LOCALES } from "@fumineko/i18n/locales";
import { defineRouting } from "next-intl/routing";

/**
 * 모든 언어를 하위 경로에 둔다. 언어가 붙은 주소는 어떤 사용자에게나 그 언어로 연다(크롤러가 모든 언어를 본다).
 * 언어 없는 주소의 판별은 next-intl 설정으로 표현되지 않아 proxy.ts가 한다(ADR 0008).
 * 고른 언어의 쿠키는 proxy.ts만 다루므로 next-intl의 쿠키는 끈다.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  localeDetection: false,
  localeCookie: false,
});
