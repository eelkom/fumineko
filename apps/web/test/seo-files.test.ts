// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("AC-2 robots.txt", () => {
  it("AC-2 공개 주소가 있으면 전체를 허용하고 sitemap을 알리며, 웹 앱을 robots로 막지 않는다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: "https://example.com/sitemap.xml" });
  });

  it("AC-2 공개 주소가 없으면 검색을 막는다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});

describe("AC-2 sitemap.xml", () => {
  it("AC-2 공개 페이지를 세 언어 절대 주소로 내고, 항목마다 언어별 주소와 x-default를 단다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    const entries = sitemap().filter((e) => e.url.endsWith("/app"));
    expect(entries.map((e) => e.url)).toEqual(["https://example.com/ko/app", "https://example.com/en/app", "https://example.com/ja/app"]);
    for (const e of entries) {
      expect(e.alternates?.languages).toEqual({
        ko: "https://example.com/ko/app",
        en: "https://example.com/en/app",
        ja: "https://example.com/ja/app",
        "x-default": "https://example.com/app",
      });
    }
    expect(JSON.stringify(sitemap())).not.toContain("/app/");
  });

  it("AC-1 약관, 처리방침, 계정 삭제 안내, 특정상거래법 표기를 세 언어로 낸다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    const urls = sitemap().map((e) => e.url);
    for (const lang of ["ko", "en", "ja"]) {
      for (const page of ["/terms", "/privacy", "/account/delete", "/tokushoho"]) expect(urls).toContain(`https://example.com/${lang}${page}`);
    }
  });

  it("AC-2 쪽지 링크 페이지는 sitemap에 없다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    expect(JSON.stringify(sitemap())).not.toContain("/n/");
  });

  it("AC-2 공개 주소가 없으면 아무 주소도 내지 않는다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(sitemap()).toEqual([]);
  });
});
