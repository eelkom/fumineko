import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// docs/<문서>.<언어>.md를 앱이 그대로 가져오는 묶음으로 만든다. 정본은 docs/*.md다.
// 웹과 모바일 모두 파일을 읽지 않고 이 묶음을 import한다.
const dir = new URL("docs/", import.meta.url);
const sources = {};
for (const name of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
  const [doc, locale] = name.slice(0, -3).split(".");
  (sources[doc] ??= {})[locale] = readFileSync(new URL(name, dir), "utf8");
}
writeFileSync(
  new URL("generated/sources.ts", import.meta.url),
  `// pnpm gen이 docs/*.md에서 만든다. 손으로 고치지 않는다.\nexport const LEGAL_SOURCES = ${JSON.stringify(sources, null, 2)} as const;\n`,
);
