// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../src", import.meta.url));
// 가운뎃점. 화면 문구에는 쓰지 않는다(문서와 주석은 쓴다)
const MIDDLE_DOT = "·";

// 화면 코드와 CSS(content로 그리는 글). 테스트 파일은 뺀다
const codeFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? codeFiles(join(dir, e.name)) : /\.(tsx?|css)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );

/** 주석을 뺀 코드. 줄 주석은 줄 맨 앞이나 공백 뒤의 //만 본다(문자열 속 주소를 지우지 않게) */
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

describe("AC-1 화면 코드와 CSS에 가운뎃점을 쓰지 않는다", () => {
  const files = codeFiles(SRC);

  it("AC-1 검사할 코드가 있다", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map((f) => [relative(SRC, f), f]))("AC-1 %s", (_, file) => {
    const lines = withoutComments(readFileSync(file, "utf8"))
      .split("\n")
      .filter((line) => line.includes(MIDDLE_DOT));
    expect(lines).toEqual([]);
  });
});
