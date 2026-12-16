// @vitest-environment node
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_DEVICE_LANGUAGES, pickStartLocale } from "@/platform/appLocale";
import { PUBLIC_PAGES } from "@/seo/publicPages";
import { appExport } from "../next.config";
// @ts-expect-error 저장소 스크립트(.mjs)라 타입이 없다
import { APP_PAGES, launcherHtml, missingServiceKeys, pruneAppExport, removeSourceMaps } from "../scripts/app-export.mjs";

const LOCALES = ["ko", "en", "ja"];

describe("앱을 켤 때 여는 언어", () => {
  it("AC-3 앱 안에서 고른 언어가 먼저다", () => {
    expect(pickStartLocale("ja", ["ko-KR"], LOCALES, "ko")).toBe("ja");
  });

  it("AC-3 고른 언어가 없으면 지원하는 첫 기기 언어, 없으면 기본 언어", () => {
    expect(pickStartLocale(null, ["fr-FR", "ja-JP", "en-US"], LOCALES, "en")).toBe("ja");
    expect(pickStartLocale(null, ["zh-Hans-CN", "ko-KR"], LOCALES, "en")).toBe("ko");
    expect(pickStartLocale(null, ["fr-FR", "de"], LOCALES, "en")).toBe("en");
    expect(pickStartLocale("xx", [], LOCALES, "en")).toBe("en");
  });

  it("AC-3 첫 파일은 고른 언어, 기기 언어, 영어 순으로 그 언어의 오늘 화면을 연다", () => {
    const html = launcherHtml();
    const script = html.slice(html.indexOf("<script>") + "<script>".length, html.indexOf("</script>"));
    const run = (stored: Record<string, string>, languages: string[]) => {
      const location = { replace: (to: string) => (location.to = to), to: "" };
      const localStorage = { getItem: (key: string) => stored[key] ?? null };
      runInNewContext(script, { location, localStorage, navigator: { languages, language: languages[0] } });
      return location.to;
    };
    expect(run({}, ["en-US"])).toBe("/en/app/");
    expect(run({ "app-device:locale": "ja" }, ["en-US"])).toBe("/ja/app/");
    expect(run({}, ["zh-Hans-CN"])).toBe("/en/app/");
    expect(run({}, ["fr"])).toBe("/en/app/");
  });

  it("앱이 넘긴 기기 언어 목록이 있으면 웹뷰가 알려 주는 첫 언어 대신 그 목록 전체로 고른다", () => {
    const html = launcherHtml();
    const script = html.slice(html.indexOf("<script>") + "<script>".length, html.indexOf("</script>"));
    const run = (stored: Record<string, string>, device: string[] | undefined, webView: string[]) => {
      const location = { replace: (to: string) => (location.to = to), to: "" };
      const localStorage = { getItem: (key: string) => stored[key] ?? null };
      const window: Record<string, unknown> = device ? { [APP_DEVICE_LANGUAGES]: device } : {};
      runInNewContext(script, { window, location, localStorage, navigator: { languages: webView, language: webView[0] } });
      return location.to;
    };
    // AC-1 기기 언어가 "중국어, 일본어" 순이면 웹뷰는 중국어만 알려 주지만 일본어로 연다
    expect(run({}, ["zh-Hans-KR", "ja-KR"], ["zh-Hans-KR"])).toBe("/ja/app/");
    // AC-2 중국어뿐이면 영어
    expect(run({}, ["zh-Hans-KR"], ["zh-Hans-KR"])).toBe("/en/app/");
    // AC-3 앱 안에서 고른 언어가 먼저다
    expect(run({ "app-device:locale": "ko" }, ["zh-Hans-KR", "ja-KR"], ["zh-Hans-KR"])).toBe("/ko/app/");
    // 목록이 비었거나 없으면 웹뷰 언어로 고른다
    expect(run({}, [], ["ja-JP"])).toBe("/ja/app/");
    expect(run({}, undefined, ["ja-JP"])).toBe("/ja/app/");
  });
});

describe("앱에 묶는 정적 빌드", () => {
  let out = "";
  afterEach(() => rmSync(out, { recursive: true, force: true }));

  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [relative(out, join(dir, e.name))]));

  it("AC-1 앱 페이지는 웹 앱 화면과 약관이고, 검색에 내는 공개 페이지와 같다", () => {
    expect([...APP_PAGES].sort()).toEqual([...PUBLIC_PAGES].sort());
  });

  it("AC-1 웹 앱 화면, 약관, 화면 파일, 단골 결제 화면 그림은 남기고 공유 쪽지, robots, sitemap, 매니페스트, 웹 아이콘은 지운다", () => {
    out = mkdtempSync(join(tmpdir(), "app-export-"));
    const put = (path: string) => {
      mkdirSync(join(out, path, ".."), { recursive: true });
      writeFileSync(join(out, path), "");
    };
    const kept = [
      "_next/static/chunks/a.js",
      "dangol/hero.webp",
      "ko/app/index.html",
      "ko/app/index.txt",
      "ko/app/me/settings/index.html",
      "en/terms/index.html",
      "ja/privacy/index.html",
      "ko/account/delete/index.html",
      "ko/licenses/index.html",
    ];
    const gone = [
      "robots.txt",
      "sitemap.xml",
      "404.html",
      "icon-512.png",
      "_not-found/index.html",
      "ko/n/c01/index.html",
      "ko/n/c01/opengraph-image",
      "ko/manifest.webmanifest",
      "ko/index.txt",
      "ko/account/other/index.html",
    ];
    [...kept, ...gone].forEach(put);
    pruneAppExport(out);
    expect(files(out).sort()).toEqual([...kept].sort());
  });
});

describe("앱 묶음의 외부 서비스 키", () => {
  it("AC-1 앱 빌드 설정은 분석, 오류 수집, 로그인 키를 덮지 않고 .env 값을 그대로 쓴다", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    const read = new Set(files.flatMap((f) => [...readFileSync(join("src", f), "utf8").matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z_]+)/g)].map((m) => m[1]!)));
    const keys = [...read].filter((k) => /POSTHOG_KEY|SENTRY_DSN|SUPABASE|GOOGLE_IOS|GOOGLE_WEB/.test(k));
    expect(keys.length).toBeGreaterThan(3);
    for (const key of keys) expect(appExport.env?.[key], key).toBeUndefined();
  });

  it("AC-1 E2E 빌드는 지금처럼 분석과 오류 수집 키를 비운다", () => {
    const config = readFileSync("playwright.config.ts", "utf8");
    expect(config).toMatch(/NEXT_PUBLIC_POSTHOG_KEY: ""/);
    expect(config).toMatch(/NEXT_PUBLIC_SENTRY_DSN: ""/);
  });

  it("AC-4 PostHog 키와 Sentry DSN 중 비어 있는 이름을 돌려준다", () => {
    const both = { NEXT_PUBLIC_POSTHOG_KEY: "phc_x", NEXT_PUBLIC_SENTRY_DSN: "https://k@o.ingest.sentry.io/1" };
    expect(missingServiceKeys(both)).toEqual([]);
    expect(missingServiceKeys({ ...both, NEXT_PUBLIC_POSTHOG_KEY: "" })).toEqual(["NEXT_PUBLIC_POSTHOG_KEY"]);
    expect(missingServiceKeys({})).toEqual(["NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_SENTRY_DSN"]);
  });
});

describe("앱 묶음의 소스맵", () => {
  let out = "";
  afterEach(() => rmSync(out, { recursive: true, force: true }));

  it("AC-4 앱 묶음 어디에 있든 .map 파일을 지우고 나머지는 남긴다", () => {
    out = mkdtempSync(join(tmpdir(), "app-maps-"));
    const put = (rel: string) => {
      mkdirSync(join(out, rel, ".."), { recursive: true });
      writeFileSync(join(out, rel), "x");
    };
    const kept = ["_next/static/chunks/a.js", "_next/static/css/b.css", "ko/app/index.html", "index.html"];
    const maps = ["_next/static/chunks/a.js.map", "_next/static/css/b.css.map", "ko/app/c.js.map"];
    [...kept, ...maps].forEach(put);
    expect(removeSourceMaps(out).sort()).toEqual([...maps].sort());
    const left = readdirSync(out, { recursive: true, encoding: "utf8" });
    expect(left.filter((f) => f.endsWith(".map"))).toEqual([]);
    for (const f of kept) expect(readFileSync(join(out, f), "utf8")).toBe("x");
  });
});

describe("앱 빌드의 공개 웹 주소", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("AC-3 공개 웹 주소 없이 앱을 빌드하면 공유 링크가 깨지지 않게 빌드를 멈춘다", async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "app");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.resetModules();
    await expect(import("../next.config")).rejects.toThrow(/NEXT_PUBLIC_SITE_URL/);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fumineko.com");
    vi.resetModules();
    await expect(import("../next.config")).resolves.toBeDefined();
  });
});
