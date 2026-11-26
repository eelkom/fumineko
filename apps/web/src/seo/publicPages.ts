import { LOCALES, type Locale } from "@nobinobi/i18n/locales";

/**
 * 검색에 내는 공개 페이지(언어를 뺀 경로). 공개 페이지를 더하면 여기에도 더한다(테스트가 페이지 파일과 대조한다).
 * 웹 앱(`/app` 아래)은 개인 화면이라 넣지 않는다.
 */
export const PUBLIC_PAGES = [""] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];

/**
 * 공개 페이지의 canonical과 언어별 주소. sitemap과 페이지 head가 함께 쓴다.
 * x-default는 언어 없는 주소다(고른 언어나 브라우저 언어로 보낸다).
 */
export function alternatesFor(lang: Locale, page: PublicPage) {
  return {
    canonical: `/${lang}${page}`,
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}${page}`])),
      "x-default": page || "/",
    } as Record<Locale | "x-default", string>,
  };
}
