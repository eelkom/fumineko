import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** 웹 앱 첫 진입 JS 예산(gzip 바이트). 정본은 docs/product/non-functional.md의 웹 앱 예산이고, 같은지 테스트가 본다. */
export const BUDGET_BYTES = 200 * 1024;
/** 웹 앱 화면마다 그 주소로 바로 들어오는 첫 진입을 잰다 */
export const APP_ROUTES = ["/[lang]/app", "/[lang]/app/report", "/[lang]/app/me"];
const NEXT_PREFIX = "/_next/";

/** HTML이 처음에 받는 스크립트 경로. 구형 브라우저만 받는 noModule은 빼고, 같은 파일은 한 번만 센다. */
export function entryScripts(html) {
  const srcs = new Set();
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    if (/\snomodule\b/i.test(tag) || !/\ssrc=/i.test(tag)) continue;
    const src = tag.match(/\ssrc=(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/i)?.slice(1).find(Boolean);
    if (!src) throw new Error(`src를 읽지 못한 스크립트: ${tag}`);
    srcs.add(src.split("?")[0]);
  }
  return [...srcs];
}

/** 빌드 폴더(.next)에서 웹 앱 경로마다 첫 진입 JS의 gzip 크기를 잰다. 빌드에 없는 화면이 있으면 멈춘다(재지 않고 넘어가지 않게). */
export function measure(nextDir, appRoutes = APP_ROUTES) {
  const manifest = JSON.parse(readFileSync(join(nextDir, "prerender-manifest.json"), "utf8"));
  const entries = Object.entries(manifest.routes);
  for (const appRoute of appRoutes) {
    if (!entries.some(([, route]) => route.srcRoute === appRoute)) throw new Error(`${appRoute}로 만든 페이지가 빌드에 없다`);
  }
  const routes = entries
    .filter(([, route]) => appRoutes.includes(route.srcRoute))
    .map(([path]) => path)
    .sort();
  return routes.map((path) => {
    const html = readFileSync(join(nextDir, "server/app", `${path}.html`), "utf8");
    const chunks = entryScripts(html).map((src) => {
      if (!src.startsWith(NEXT_PREFIX)) throw new Error(`${path}: 빌드 밖 스크립트 ${src}`);
      return { src, bytes: gzipSync(readFileSync(join(nextDir, src.slice(NEXT_PREFIX.length)))).length };
    });
    chunks.sort((a, b) => b.bytes - a.bytes);
    return { path, bytes: chunks.reduce((sum, c) => sum + c.bytes, 0), chunks };
  });
}
