// @vitest-environment node
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it } from "vitest";
import { pickStartLocale } from "@/platform/appLocale";
import { PUBLIC_PAGES } from "@/seo/publicPages";
// @ts-expect-error 저장소 스크립트(.mjs)라 타입이 없다
import { APP_PAGES, launcherHtml, pruneAppExport } from "../scripts/app-export.mjs";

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
});

describe("앱에 묶는 정적 빌드", () => {
  let out = "";
  afterEach(() => rmSync(out, { recursive: true, force: true }));

  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [relative(out, join(dir, e.name))]));

  it("AC-1 앱 페이지는 웹 앱 화면과 약관이고, 검색에 내는 공개 페이지와 같다", () => {
    expect([...APP_PAGES].sort()).toEqual([...PUBLIC_PAGES].sort());
  });

  it("AC-1 웹 앱 화면, 약관, 화면 파일은 남기고 공유 쪽지, robots, sitemap, 매니페스트, 웹 아이콘은 지운다", () => {
    out = mkdtempSync(join(tmpdir(), "app-export-"));
    const put = (path: string) => {
      mkdirSync(join(out, path, ".."), { recursive: true });
      writeFileSync(join(out, path), "");
    };
    const kept = [
      "_next/static/chunks/a.js",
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

describe("앱 묶음에 넣지 않는 외부 서비스 키", () => {
  it("앱 빌드 설정이 src가 읽는 분석, 오류 수집 키를 모두 빈 값으로 덮고, 로그인 설정은 그대로 둔다", async () => {
    const { appExport } = await import("../next.config");
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    const read = new Set(files.flatMap((f) => [...readFileSync(join("src", f), "utf8").matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z_]+)/g)].map((m) => m[1]!)));
    const serviceKeys = [...read].filter((k) => /POSTHOG_KEY|SENTRY_DSN/.test(k)).sort();
    expect(serviceKeys.length).toBeGreaterThan(0);
    for (const key of serviceKeys) expect(appExport.env?.[key], key).toBe("");
    const loginKeys = [...read].filter((k) => /SUPABASE|GOOGLE_IOS/.test(k));
    expect(loginKeys.length).toBeGreaterThan(2);
    for (const key of loginKeys) expect(appExport.env?.[key], key).toBeUndefined();
  });
});
