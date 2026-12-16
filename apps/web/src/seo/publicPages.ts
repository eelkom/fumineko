import { LOCALES, type Locale } from "@fumineko/i18n/locales";
import { LEGAL_PATHS } from "@fumineko/legal/versions";
import { LICENSES_PATH } from "@/shared/lib/legalLinkOrder";

/**
 * 검색에 내는 공개 페이지(언어를 뺀 경로). `[lang]` 아래 page를 더하면 여기나 `UNLISTED_PAGES`에 더한다(테스트가 페이지 파일과 대조한다).
 * 별도 첫 페이지 없이 웹 앱 첫 화면(`/app`)이 그 자리다. 그 아래 화면(`/app/me` 등)은 개인 화면이라 넣지 않는다.
 * 약관, 처리방침, 회원탈퇴 안내, 특정상거래법 표기 경로는 `@fumineko/legal`의 `LEGAL_PATHS`가 정하고, 오픈소스 라이선스는 웹에만 있다.
 */
export const PUBLIC_PAGES = ["/app", LEGAL_PATHS.terms, LEGAL_PATHS.privacy, LEGAL_PATHS["account-delete"], LEGAL_PATHS.tokushoho, LICENSES_PATH] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];

/**
 * `[lang]` 아래 있지만 검색 목록에 내지 않는 페이지. 색인을 막지는 않는다(noindex 없음).
 * 쪽지 링크(`/n/[noteId]`)는 공유한 링크로 들어오는 곳이고, 쪽지 풀 전체만큼 짧은 페이지라 목록에 넣으면 공개 페이지가 묻힌다.
 */
export const UNLISTED_PAGES = ["/n/[noteId]"] as const;

/**
 * 공개 페이지의 canonical과 언어별 주소. sitemap과 페이지 head가 함께 쓴다.
 * x-default는 언어 없는 주소다(고른 언어나 브라우저 언어로 보낸다).
 */
export function alternatesFor(lang: Locale, page: PublicPage) {
  return {
    canonical: `/${lang}${page}`,
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}${page}`])),
      "x-default": page,
    } as Record<Locale | "x-default", string>,
  };
}
