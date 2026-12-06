import type { MetadataRoute } from "next";
import { isSiteConfigured, siteUrl } from "@/seo/siteUrl";

/** 빌드 때 한 번 만든다(앱용 정적 내보내기도 받는다) */
export const dynamic = "force-static";

/**
 * 공개 주소가 정해진 배포만 검색을 허용하고 sitemap을 알린다(아니면 로컬 주소가 색인되지 않게 막는다).
 * 웹 앱(`/app`)은 여기서 막지 않는다. 막으면 크롤러가 응답의 noindex 헤더를 보지 못한다.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isSiteConfigured()) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
