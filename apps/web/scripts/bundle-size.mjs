import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** 웹 앱 첫 진입 JS 예산(gzip 바이트). 정본은 docs/product/non-functional.md의 웹 앱 예산이고, 같은지 테스트가 본다. */
export const BUDGET_BYTES = 200 * 1024;
const APP_ROUTE = "/[lang]/app";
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

/** 빌드 폴더(.next)에서 웹 앱 경로마다 첫 진입 JS의 gzip 크기를 잰다. */
export function measure(nextDir) {
  const manifest = JSON.parse(readFileSync(join(nextDir, "prerender-manifest.json"), "utf8"));
  const routes = Object.entries(manifest.routes)
    .filter(([, route]) => route.srcRoute === APP_ROUTE)
    .map(([path]) => path)
    .sort();
  if (routes.length === 0) throw new Error(`${APP_ROUTE}로 만든 페이지가 빌드에 없다`);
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
