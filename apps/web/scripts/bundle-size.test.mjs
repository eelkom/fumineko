// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { APP_ROUTES, BUDGET_BYTES, entryScripts, measure } from "./bundle-size.mjs";

const CHECK = fileURLToPath(new URL("./check-bundle-size.mjs", import.meta.url));
const made = [];
afterEach(() => made.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** 가짜 .next 폴더. chunks는 파일 이름 → 바이트 수, 무작위 바이트라 gzip 크기가 거의 그대로다. */
function fakeBuild({ chunks, pages }) {
  const dir = mkdtempSync(join(tmpdir(), "bundle-size-"));
  made.push(dir);
  mkdirSync(join(dir, "static/chunks"), { recursive: true });
  for (const [name, size] of Object.entries(chunks)) writeFileSync(join(dir, "static/chunks", name), randomBytes(size));
  const routes = {};
  for (const [path, { srcRoute, html }] of Object.entries(pages)) {
    routes[path] = { srcRoute };
    mkdirSync(join(dir, "server/app", path, ".."), { recursive: true });
    writeFileSync(join(dir, "server/app", `${path}.html`), html);
  }
  writeFileSync(join(dir, "prerender-manifest.json"), JSON.stringify({ routes }));
  return dir;
}

const script = (name, attrs = "") => `<script src="/_next/static/chunks/${name}" async=""${attrs}></script>`;
/** 검사 명령은 웹 앱 화면을 모두 잰다. 오늘 화면만 다르게 둔 빌드에 나머지 화면을 작은 스크립트로 채운다 */
const withOtherScreens = (pages) => ({
  ...pages,
  "/ko/app/report": { srcRoute: "/[lang]/app/report", html: script("a.js") },
  "/ko/app/me": { srcRoute: "/[lang]/app/me", html: script("a.js") },
});
const run = (dir) => spawnSync(process.execPath, [CHECK, "--dir", dir], { encoding: "utf8" });

describe("AC-2 첫 진입 JS 크기 검사", () => {
  it("AC-2 noModule 스크립트와 인라인 스크립트는 세지 않고, 같은 파일은 한 번만 센다", () => {
    const html = `${script("a.js")}${script("a.js")}${script("b.js?dpl=1")}${script("poly.js", ' noModule=""')}<script>self.x=1</script>`;
    expect(entryScripts(html)).toEqual(["/_next/static/chunks/a.js", "/_next/static/chunks/b.js"]);
    expect(entryScripts(`<script src='/_next/c.js'></script><SCRIPT SRC=/_next/d.js></SCRIPT>`)).toEqual(["/_next/c.js", "/_next/d.js"]);
    expect(() => entryScripts(`<script src=""></script>`)).toThrow(/src/);
  });

  it("AC-2 예산 숫자가 non-functional.md 웹 앱 예산과 같다", () => {
    const nfr = readFileSync(fileURLToPath(new URL("../../../docs/product/non-functional.md", import.meta.url)), "utf8");
    const budgetKb = Number(nfr.match(/웹 앱 첫 진입의 JavaScript는 gzip (\d+)KB 이하/)?.[1]);
    expect(BUDGET_BYTES).toBe(budgetKb * 1024);
  });

  it("AC-2 웹 앱 경로만 재고 언어가 늘어도 모두 잰다", () => {
    const dir = fakeBuild({
      chunks: { "a.js": 1000, "big.js": 300_000 },
      pages: {
        "/ko": { srcRoute: "/[lang]", html: script("big.js") },
        "/ko/app": { srcRoute: "/[lang]/app", html: script("a.js") },
        "/fr/app": { srcRoute: "/[lang]/app", html: script("a.js") },
      },
    });
    const pages = measure(dir, ["/[lang]/app"]);
    expect(pages.map((p) => p.path)).toEqual(["/fr/app", "/ko/app"]);
    expect(pages[0].bytes).toBeGreaterThan(1000);
    expect(pages[0].bytes).toBeLessThan(1200);
  });

  it("AC-2 웹 앱 화면(오늘, 리포트, 마이페이지)을 모두 재고, 빌드에 없는 화면이 있으면 멈춘다", () => {
    expect(APP_ROUTES).toEqual(["/[lang]/app", "/[lang]/app/report", "/[lang]/app/me"]);
    const pages = Object.fromEntries(APP_ROUTES.map((r) => [r.replace("[lang]", "ko"), { srcRoute: r, html: script("a.js") }]));
    const all = fakeBuild({ chunks: { "a.js": 1000 }, pages });
    expect(measure(all).map((p) => p.path)).toEqual(["/ko/app", "/ko/app/me", "/ko/app/report"]);
    const noReport = fakeBuild({ chunks: { "a.js": 1000 }, pages: { "/ko/app": pages["/ko/app"], "/ko/app/me": pages["/ko/app/me"] } });
    expect(() => measure(noReport)).toThrow(/\/\[lang\]\/app\/report/);
  });

  it("AC-2 예산 안이면 0으로, 넘는 페이지가 있으면 0이 아닌 코드로 끝난다", () => {
    const under = fakeBuild({
      chunks: { "a.js": 10_000, "poly.js": BUDGET_BYTES + 50_000 },
      pages: withOtherScreens({ "/ko/app": { srcRoute: "/[lang]/app", html: script("a.js") + script("poly.js", ' noModule=""') } }),
    });
    expect(run(under).status).toBe(0);

    const over = fakeBuild({
      chunks: { "a.js": 10_000, "big.js": BUDGET_BYTES },
      pages: withOtherScreens({
        "/ko/app": { srcRoute: "/[lang]/app", html: script("a.js") },
        "/ja/app": { srcRoute: "/[lang]/app", html: script("a.js") + script("big.js") },
      }),
    });
    const result = run(over);
    expect(result.status).not.toBe(0);
    expect(result.stdout).toMatch(/\/ja\/app .* 넘음/);
  });

  it("AC-2 프로덕션 빌드가 없으면 0이 아닌 코드로 끝나고 빌드부터 하라고 알린다", () => {
    const devOnly = mkdtempSync(join(tmpdir(), "bundle-size-"));
    made.push(devOnly);
    for (const dir of [join(tmpdir(), "no-such-next-dir"), devOnly]) {
      const result = run(dir);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toMatch(/build/);
    }
  });
});
