// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Metadata } from "next";
import { LOCALES } from "@fumineko/i18n/locales";
import { alternatesFor, PUBLIC_PAGES, UNLISTED_PAGES } from "@/seo/publicPages";

const LANG_DIR = fileURLToPath(new URL("../src/app/[lang]", import.meta.url));

const isPage = (name: string) => /^page(\.web)?\.tsx?$/.test(name);

/**
 * `[lang]` 아래 page 파일의 경로. 없는 주소(`[...rest]`)는 공개 페이지가 아니다.
 * 웹 앱(`app/`)은 첫 화면만 공개 페이지이고, 그 아래 화면은 개인 화면이다
 */
const pagePaths = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (!e.isDirectory()) return isPage(e.name) ? [relative(LANG_DIR, dir)] : [];
    if (e.name.startsWith("[...")) return [];
    if (e.name === "app") return readdirSync(join(dir, e.name)).some(isPage) ? [relative(LANG_DIR, join(dir, e.name))] : [];
    return pagePaths(join(dir, e.name));
  });

describe("공개 페이지 목록", () => {
  it("AC-1 [lang] 아래 page는 모두 검색 목록이나 검색에서 뺀 목록 중 한 곳에 있다", () => {
    expect(pagePaths(LANG_DIR).map((p) => (p ? `/${p}` : "")).sort()).toEqual(
      [...PUBLIC_PAGES, ...UNLISTED_PAGES].sort(),
    );
  });

  it.each(PUBLIC_PAGES.flatMap((page) => LOCALES.map((lang) => [lang, page] as const)))(
    "AC-2 /%s%s 페이지가 언어별 주소와 canonical을 낸다",
    async (lang, page) => {
      const mod = (await import(/* @vite-ignore */ `${LANG_DIR}${page}/page.tsx`)) as {
        generateMetadata?: (p: { params: Promise<{ lang: string }> }) => Promise<Metadata>;
      };
      const metadata = await mod.generateMetadata?.({ params: Promise.resolve({ lang }) });
      expect(metadata?.alternates).toEqual(alternatesFor(lang, page));
    },
  );
});
