import { DEFAULT_LOCALE, LOCALES } from "@nobinobi/i18n";
import { defineRouting } from "next-intl/routing";

/** 모든 언어를 하위 경로에 둔다. 접속 언어로 강제 이동하지 않아 크롤러가 모든 언어를 본다(ADR 0003). */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  localeDetection: false,
});
