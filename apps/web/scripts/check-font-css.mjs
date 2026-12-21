import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkFontCss } from "./font-css.mjs";

const { values } = parseArgs({ options: { dir: { type: "string", default: ".next" } } });
const nextDir = resolve(values.dir);
if (!existsSync(join(nextDir, "prerender-manifest.json"))) {
  console.error(`${nextDir}에 프로덕션 빌드가 없다. 먼저 pnpm --filter @fumineko/web build를 돌린다`);
  process.exit(1);
}

const pages = checkFontCss(nextDir);
const wrong = pages.filter((page) => page.problem);
for (const page of wrong) console.error(`${page.path}  ${page.problem}`);
console.log(`일본어 글꼴 선언: ${pages.length}쪽 가운데 ${wrong.length}쪽이 언어와 맞지 않는다`);
if (wrong.length) process.exitCode = 1;
