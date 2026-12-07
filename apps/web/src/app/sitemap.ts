import { LOCALES } from "@fumineko/i18n/locales";
import type { MetadataRoute } from "next";
import { alternatesFor, PUBLIC_PAGES } from "@/seo/publicPages";
import { isSiteConfigured, siteUrl } from "@/seo/siteUrl";

/** 빌드 때 한 번 만든다(앱용 정적 내보내기도 받는다) */
export const dynamic = "force-static";

/**
 * 공개 페이지마다 세 언어 주소와 그 언어별 주소. 언어 없는 주소는 다른 언어로 보내는 곳이라 넣지 않는다.
 * 공개 주소가 없는 배포는 robots.txt처럼 아무것도 내지 않는다.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!isSiteConfigured()) return [];
  const origin = siteUrl();
  const absolute = (path: string) => `${origin}${path}`;
  return PUBLIC_PAGES.flatMap((page) =>
    LOCALES.map((lang) => {
      const { canonical, languages } = alternatesFor(lang, page);
      return {
        url: absolute(canonical),
        alternates: { languages: Object.fromEntries(Object.entries(languages).map(([l, path]) => [l, absolute(path)])) },
      };
    }),
  );
}
