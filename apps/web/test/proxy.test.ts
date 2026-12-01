// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy, { config } from "../src/proxy";

const request = (path: string, { cookie, language, origin = "http://localhost" }: { cookie?: string; language?: string; origin?: string } = {}) =>
  new NextRequest(new URL(path, origin), {
    headers: { ...(cookie ? { cookie: `NEXT_LOCALE=${cookie}` } : {}), ...(language ? { "accept-language": language } : {}) },
  });

const location = (path: string, options?: Parameters<typeof request>[1]) => {
  const response = proxy(request(path, options)) as Response;
  return { status: response.status, to: response.headers.get("location"), setCookie: response.headers.get("set-cookie") };
};

describe("AC-1 언어 없는 주소는 판별한 언어의 같은 경로로 보낸다", () => {
  it("AC-1 웹 앱 경로와 쿼리를 보존하고, 루트는 웹 앱 첫 화면으로 보낸다", () => {
    expect(location("/", { language: "ja-JP" })).toMatchObject({ status: 307, to: "http://localhost/ja/app" });
    expect(location("/app", { language: "en-US" })).toMatchObject({ status: 307, to: "http://localhost/en/app" });
    expect(location("/app/report?week=1", { language: "ja" })).toMatchObject({ to: "http://localhost/ja/app/report?week=1" });
  });

  it("AC-1 고른 언어(쿠키)가 먼저이고, 없으면 기본 언어다", () => {
    expect(location("/app", { cookie: "en", language: "ja" }).to).toBe("http://localhost/en/app");
    expect(location("/app", { language: "fr-FR" }).to).toBe("http://localhost/ko/app");
    expect(location("/app").to).toBe("http://localhost/ko/app");
  });

  it("AC-1 보낼 때 쿠키를 쓰지 않고, 공유 캐시에 남기지 않는다", () => {
    expect(location("/app", { language: "ja" }).setCookie).toBeNull();
    expect((proxy(request("/app", { language: "ja" })) as Response).headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("AC-3 언어 메뉴로 고른 언어를 서버가 기억한다", () => {
  it("AC-3 표시가 붙은 주소는 그 언어를 1년 동안 쿠키에 남기고 표시를 뗀 주소로 보낸다", () => {
    const response = proxy(request("/ja/app?remember", { cookie: "en" })) as Response;
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/ja/app");
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^NEXT_LOCALE=ja;/);
    expect(cookie).toMatch(/Max-Age=31536000/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it("AC-3 다른 쿼리는 남기고, https에서는 Secure를 붙인다", () => {
    const response = proxy(request("/en/app/report?week=1&remember", { origin: "https://example.com" })) as Response;
    expect(response.headers.get("location")).toBe("https://example.com/en/app/report?week=1");
    expect(response.headers.get("set-cookie")).toMatch(/Secure/i);
  });
});

describe("AC-2 언어가 붙은 주소는 그대로 연다", () => {
  it("AC-2 쿠키·브라우저 언어가 달라도 옮기지 않고 쿠키를 덮어쓰지 않는다", () => {
    for (const path of ["/ko/app", "/ja/app/report"]) {
      const result = location(path, { cookie: "en", language: "ja-JP" });
      expect(result.to, path).toBeNull();
      expect(result.setCookie ?? "", path).not.toMatch(/NEXT_LOCALE/);
    }
  });

  it("AC-2 언어만 있는 주소는 쿠키를 쓰지 않고 그 언어의 웹 앱 첫 화면으로 임시 이동한다", () => {
    expect(location("/ja", { cookie: "en", language: "ko" })).toMatchObject({ status: 307, to: "http://localhost/ja/app", setCookie: null });
    expect(location("/en?utm_source=x").to).toBe("http://localhost/en/app?utm_source=x");
    expect(location("/KO", { cookie: "en" })).toMatchObject({ status: 307, to: "http://localhost/ko/app", setCookie: null });
  });

  it("AC-2 대소문자만 다른 언어는 판별하지 않고 바른 표기로 옮긴다", () => {
    const result = location("/KO/app", { cookie: "en", language: "ja" });
    expect(result.to).toBe("http://localhost/ko/app");
    expect(result.setCookie ?? "").not.toMatch(/NEXT_LOCALE/);
  });

  it("AC-2 정적 파일과 _next는 프록시를 거치지 않는다", () => {
    const [matcher] = config.matcher;
    const matches = (path: string) => new RegExp(`^${matcher}$`).test(path);
    expect(matches("/app")).toBe(true);
    expect(matches("/ko/app")).toBe(true);
    expect(matches("/_next/static/chunks/a.js")).toBe(false);
    expect(matches("/favicon.ico")).toBe(false);
    expect(matches("/ko/manifest.webmanifest")).toBe(false);
    expect(matches("/robots.txt")).toBe(false);
    expect(matches("/sitemap.xml")).toBe(false);
  });
});

describe("예전 주간 주소는 월간으로 보낸다", () => {
  it("AC-2 돌아보기의 `?view=week`는 보기만 뗀 돌아보기 주소로 보내고 다른 쿼리는 남긴다", () => {
    expect(location("/ko/app/report?view=week")).toMatchObject({ status: 307, to: "http://localhost/ko/app/report" });
    expect(location("/ja/app/report?view=week&x=1").to).toBe("http://localhost/ja/app/report?x=1");
  });

  it("AC-2 다른 화면의 view 쿼리와 다른 보기 값은 건드리지 않는다", () => {
    expect(location("/ko/app/report?view=month").to).toBeNull();
    expect(location("/ko/app?view=week").to).toBeNull();
  });
});
