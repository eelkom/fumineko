import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { BUDGET_BYTES, measure } from "./bundle-size.mjs";

const { values } = parseArgs({ options: { dir: { type: "string", default: ".next" } } });
const nextDir = resolve(values.dir);
if (!existsSync(join(nextDir, "prerender-manifest.json"))) {
  console.error(`${nextDir}에 프로덕션 빌드가 없다. 먼저 pnpm --filter @fumineko/web build를 돌린다`);
  process.exit(1);
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`;
const pages = measure(nextDir);
for (const page of pages) {
  const verdict = page.bytes <= BUDGET_BYTES ? "통과" : "넘음";
  console.log(`${page.path}  ${kb(page.bytes)} / ${kb(BUDGET_BYTES)}  ${verdict}`);
  for (const chunk of page.chunks.slice(0, 5)) console.log(`  ${kb(chunk.bytes).padStart(8)}  ${chunk.src}`);
}
if (pages.some((page) => page.bytes > BUDGET_BYTES)) process.exitCode = 1;
