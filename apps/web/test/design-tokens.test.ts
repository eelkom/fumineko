// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../src", import.meta.url));
// 캐릭터 그림은 털·눈·그림자처럼 그림 자체의 색을 직접 쓴다
const ILLUSTRATION = ["features/pet/Pet.module.css"];

const cssFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? cssFiles(join(dir, e.name)) : e.name.endsWith(".css") ? [join(dir, e.name)] : [],
  );

// 이름 색. transparent, currentColor, inherit는 색 값을 정하지 않으므로 허용한다
const NAMED_COLOR = /(^|[\s,(])(white|black|gr[ae]y|silver|red|blue|green|yellow|orange|purple|pink|brown|navy|teal)(?=$|[\s,)])/i;

/** 주석을 뺀 선언들 */
const declarations = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)].map(([, prop, value]) => ({ prop: prop!, value: value!.trim() }));

describe("AC-2 화면 CSS는 색·글꼴·모서리를 디자인 토큰으로만 쓴다", () => {
  const files = cssFiles(SRC).filter((f) => !ILLUSTRATION.includes(relative(SRC, f)));

  it("AC-2 검사할 CSS가 있다", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((f) => [relative(SRC, f), f]))("AC-2 %s", (_, file) => {
    const problems = declarations(readFileSync(file, "utf8")).flatMap(({ prop, value }) => {
      if (/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i.test(value) || NAMED_COLOR.test(value)) return [`${prop}: ${value} (색은 --color-* 토큰)`];
      if ((prop === "font-family" && !value.startsWith("var(")) || (prop === "font" && /["']/.test(value))) return [`${prop}: ${value} (글꼴은 --font-family-* 토큰)`];
      if (prop === "border-radius" && !/^(0|var\(--radius-[a-z-]+\))$/.test(value)) return [`${prop}: ${value} (모서리는 --radius-* 토큰)`];
      return [];
    });
    expect(problems).toEqual([]);
  });
});
