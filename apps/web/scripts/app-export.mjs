// 앱(Capacitor)에 묶는 정적 빌드를 마무리한다. `next build`가 `out/`에 내보낸 뒤 돈다.
// 앱 화면, 약관, 단골 결제 화면과 앱 아이콘 화면 그림만 남기고 웹에만 필요한 것(공유 쪽지와 미리보기 이미지, robots, sitemap, 매니페스트, 웹 아이콘)을 지운 다음,
// 기기 언어를 골라 그 언어의 오늘 화면을 여는 첫 파일(index.html)을 쓴다. 소스맵은 앱에 넣지 않고(Sentry에는 빌드가 올린다),
// 분석이나 오류 수집 키가 비었으면 경고한다.
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { DEFAULT_LOCALE, LOCALES } from "@fumineko/i18n/locales";
import { LEGAL_PATHS } from "@fumineko/legal/versions";
import { ColorBg } from "@fumineko/tokens";
import { APP_DEVICE_LANGUAGES, APP_LOCALE_MEMORY, pickStartLocale } from "../src/platform/appLocale.ts";
import { deviceMemoryKey } from "../src/platform/deviceMemory.ts";
import { LICENSES_PATH } from "../src/shared/lib/legalLinkOrder.ts";

/** 앱에 묶는 페이지(언어를 뺀 경로). 웹 앱 화면 전부와 약관 */
export const APP_PAGES = ["/app", ...Object.values(LEGAL_PATHS), LICENSES_PATH];

/** 언어 폴더 밖에서 남기는 것. 화면의 JS·CSS·글꼴, 단골 결제 화면 그림, 앱 아이콘 화면 그림이다 */
const KEEP_AT_ROOT = new Set(["_next", "dangol", "app-icons"]);

/** 앱을 켜면 처음 여는 파일. 고른 언어, 기기 언어(앱이 넘긴 목록 전체, 없으면 웹뷰 언어), 기본 언어 순으로 골라 그 언어의 오늘 화면으로 바로 옮긴다 */
export function launcherHtml() {
  const pick = `(${pickStartLocale.toString()})`;
  const script = [
    "var saved = null;",
    `try { saved = localStorage.getItem(${JSON.stringify(deviceMemoryKey(APP_LOCALE_MEMORY))}); } catch (e) {}`,
    // iOS 앱은 기기 언어 목록 전체를 넣어 둔다. 웹뷰의 navigator.languages는 첫 언어 하나뿐이다
    `var device = typeof window !== "undefined" && window[${JSON.stringify(APP_DEVICE_LANGUAGES)}];`,
    "var languages = device && device.length ? device : navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];",
    `var locale = ${pick}(saved, languages, ${JSON.stringify(LOCALES)}, ${JSON.stringify(DEFAULT_LOCALE)});`,
    // 정적 빌드는 페이지마다 폴더의 index.html이라 끝에 /를 붙인다
    'location.replace("/" + locale + "/app/");',
  ].join("\n");
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>html, body { margin: 0; height: 100%; background: ${ColorBg}; }</style>
<script>
${script}
</script>
</head>
<body></body>
</html>
`;
}

/** 내보낸 폴더에서 앱에 묶지 않는 것을 지운다. 지운 경로(out 기준)를 돌려준다 */
export function pruneAppExport(outDir) {
  const removed = [];
  const visit = (rel, inLocale) => {
    for (const entry of readdirSync(join(outDir, rel), { withFileTypes: true })) {
      const path = rel ? `${rel}/${entry.name}` : entry.name;
      if (!inLocale) {
        if (KEEP_AT_ROOT.has(entry.name)) continue;
        if (entry.isDirectory() && LOCALES.includes(entry.name)) {
          visit(path, true);
          continue;
        }
      } else {
        // 언어를 뺀 경로. 앱 페이지거나 그 아래면 남기고, 앱 페이지로 가는 길이면 안으로 들어간다
        const page = path.slice(path.indexOf("/"));
        if (APP_PAGES.some((p) => page === p || page.startsWith(`${p}/`))) continue;
        if (entry.isDirectory() && APP_PAGES.some((p) => p.startsWith(`${page}/`))) {
          visit(path, true);
          continue;
        }
      }
      rmSync(join(outDir, path), { recursive: true, force: true });
      removed.push(path);
    }
  };
  visit("", false);
  return removed;
}

/** 앱 묶음 어디에 있든 소스맵(.map)을 지운다. 지운 경로(out 기준)를 돌려준다 */
export function removeSourceMaps(outDir) {
  const maps = readdirSync(outDir, { recursive: true, encoding: "utf8" }).filter((path) => path.endsWith(".map"));
  for (const path of maps) rmSync(join(outDir, path), { force: true });
  return maps;
}

/** 앱에서 오류와 이용 분석을 보내려면 있어야 하는 키 */
const SERVICE_KEYS = ["NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_SENTRY_DSN"];

/** 비어 있는 분석, 오류 수집 키의 이름 */
export const missingServiceKeys = (env) => SERVICE_KEYS.filter((key) => !env[key]);


if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = resolve(process.argv[2] ?? "out");
  const removed = pruneAppExport(outDir);
  const maps = removeSourceMaps(outDir);
  writeFileSync(join(outDir, "index.html"), launcherHtml());
  console.log(`앱 묶음: ${outDir} (뺀 것 ${removed.length}개, 소스맵 ${maps.length}개, 첫 파일 index.html)`);
  // next build와 같은 규칙으로 .env를 읽어, 빌드에 들어간 값과 같은 것을 본다
  nextEnv.loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });
  const missing = missingServiceKeys(process.env);
  if (missing.length > 0) console.warn(`경고: 비어 있는 키(${missing.join(", ")}) 때문에 이 앱 묶음은 오류와 이용 분석을 보내지 않는다`);
}
