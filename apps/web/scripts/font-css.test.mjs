// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { checkFontCss, declaredFonts, linkedStylesheets } from "./font-css.mjs";

const CHECK = fileURLToPath(new URL("./check-font-css.mjs", import.meta.url));
const made = [];
afterEach(() => made.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const face = (name) => `@font-face{font-family:${name};src:url(a.woff2)}`;
const link = (name) => `<link rel="stylesheet" href="/_next/static/${name}" data-precedence="next"/>`;
const CSS = { "common.css": face("Noto Sans KR"), "jp.css": face("Noto Sans JP") + face("Noto Sans JP Fallback"), "hand.css": face('"Hachi Maru Pop"') };

/** 가짜 .next 폴더. pages는 경로 → 연결한 CSS 파일 이름 */
function fakeBuild(pages) {
  const dir = mkdtempSync(join(tmpdir(), "font-css-"));
  made.push(dir);
  mkdirSync(join(dir, "static"), { recursive: true });
  for (const [name, css] of Object.entries(CSS)) writeFileSync(join(dir, "static", name), css);
  const routes = {};
  for (const [path, files] of Object.entries(pages)) {
    routes[path] = { srcRoute: path.replace(/^\/\w+/, "/[lang]") };
    mkdirSync(join(dir, "server/app", path, ".."), { recursive: true });
    writeFileSync(join(dir, "server/app", `${path}.html`), files.map(link).join(""));
  }
  writeFileSync(join(dir, "prerender-manifest.json"), JSON.stringify({ routes }));
  return dir;
}

const COMMON = ["common.css"];
const ALL = ["common.css", "jp.css", "hand.css"];
const GOOD = { "/ko/app": COMMON, "/en/app": COMMON, "/ja/app": ALL };
const run = (dir) => spawnSync(process.execPath, [CHECK, "--dir", dir], { encoding: "utf8" });

describe("AC-2 일본어 글꼴 선언 검사", () => {
  it("연결한 스타일시트만 읽고 미리 받기는 뺀다", () => {
    const html = `${link("a.css")}<link href="/_next/b.css?v=1" rel="stylesheet" as="style"/><link rel="preload" href="/_next/c.css" as="style"/>`;
    expect(linkedStylesheets(html)).toEqual(["/_next/static/a.css", "/_next/b.css"]);
    expect(() => linkedStylesheets(`<link rel="stylesheet">`)).toThrow(/href/);
  });

  it("선언한 글꼴만 세고 글꼴 목록에 이름만 있는 것은 세지 않는다", () => {
    expect([...declaredFonts(`${CSS["hand.css"]}${face("Inter Tight")}p{font-family:Noto Sans JP}`)]).toEqual(["Hachi Maru Pop", "Inter Tight"]);
  });

  it("한국어와 영어에 없고 일본어에 둘 다 있으면 통과한다", () => {
    expect(checkFontCss(fakeBuild(GOOD)).map((p) => p.problem)).toEqual([null, null, null]);
    expect(run(fakeBuild(GOOD)).status).toBe(0);
  });

  it("한국어나 영어가 하나라도 받거나, 일본어에 하나라도 없으면 실패한다", () => {
    for (const [page, files, message] of [
      ["/ko/app", ALL, "/ko/app  Noto Sans JP, Hachi Maru Pop 선언이 있다"],
      ["/en/app", ["common.css", "hand.css"], "/en/app  Hachi Maru Pop 선언이 있다"],
      ["/ko/terms", ["jp.css"], "/ko/terms  Noto Sans JP 선언이 있다"],
      ["/ja/app", ["common.css", "jp.css"], "/ja/app  Hachi Maru Pop 선언이 없다"],
    ]) {
      const result = run(fakeBuild({ ...GOOD, [page]: files }));
      expect(result.status).toBe(1);
      expect(result.stderr.trim()).toBe(message);
    }
  });

  it("빌드나 꼭 봐야 하는 페이지가 없으면 통과시키지 않는다", () => {
    expect(run(join(tmpdir(), "no-such-next-dir")).status).toBe(1);
    expect(() => checkFontCss(fakeBuild({ "/ko/app": COMMON, "/en/app": COMMON }))).toThrow("/ja/app");
  });
});
