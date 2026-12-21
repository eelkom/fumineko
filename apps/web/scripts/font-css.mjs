import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** 일본어 화면에서만 받는 글꼴. 선언(@font-face)만으로 gzip 약 97KB라 다른 언어의 첫 화면을 늦춘다 */
export const JA_ONLY_FONTS = ["Noto Sans JP", "Hachi Maru Pop"];
/** 빌드에 꼭 있어야 하는 페이지. 하나라도 없으면 재지 않고 넘어가는 셈이라 멈춘다 */
export const REQUIRED_PAGES = ["/ko/app", "/en/app", "/ja/app"];
const NEXT_PREFIX = "/_next/";

/** HTML이 연결하는 스타일시트 경로. 미리 받기(preload)는 그리기를 막지 않아 뺀다 */
export function linkedStylesheets(html) {
  const hrefs = new Set();
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\srel=["']?stylesheet\b/i.test(tag)) continue;
    const href = tag.match(/\shref=(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/i)?.slice(1).find(Boolean);
    if (!href) throw new Error(`href를 읽지 못한 스타일시트: ${tag}`);
    hrefs.add(href.split("?")[0]);
  }
  return [...hrefs];
}

/** CSS가 @font-face로 선언한 글꼴 이름 */
export function declaredFonts(css) {
  const names = new Set();
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const name = body.match(/font-family:\s*(?:"([^"]+)"|'([^']+)'|([^;]+))/i)?.slice(1).find(Boolean);
    if (name) names.add(name.trim());
  }
  return names;
}

/** 빌드 폴더(.next)의 언어별 페이지마다 연결된 CSS에서 일본어 글꼴 선언을 찾아, 언어와 맞지 않으면 problem에 적는다 */
export function checkFontCss(nextDir) {
  const { routes } = JSON.parse(readFileSync(join(nextDir, "prerender-manifest.json"), "utf8"));
  const htmlOf = (path) => join(nextDir, "server/app", `${path}.html`);
  const paths = Object.keys(routes)
    .filter((path) => routes[path].srcRoute?.startsWith("/[lang]") && existsSync(htmlOf(path)))
    .sort();
  for (const path of REQUIRED_PAGES) if (!paths.includes(path)) throw new Error(`${path} 페이지가 빌드에 없다`);
  return paths.map((path) => {
    const fonts = new Set();
    for (const href of linkedStylesheets(readFileSync(htmlOf(path), "utf8"))) {
      if (!href.startsWith(NEXT_PREFIX)) throw new Error(`${path}: 빌드 밖 스타일시트 ${href}`);
      for (const name of declaredFonts(readFileSync(join(nextDir, href.slice(NEXT_PREFIX.length)), "utf8"))) fonts.add(name);
    }
    const shouldDeclare = path.split("/")[1] === "ja";
    const wrong = JA_ONLY_FONTS.filter((name) => fonts.has(name) !== shouldDeclare);
    return { path, problem: wrong.length ? `${wrong.join(", ")} 선언이 ${shouldDeclare ? "없다" : "있다"}` : null };
  });
}
