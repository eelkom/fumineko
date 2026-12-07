// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { webOnly } from "../next.config";

const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8");
const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").trim();

describe("앱 빌드에서만 싣는 화면 규칙", () => {
  const app = rules(read("src/platform/nativeShell.css"));

  it("AC-2 화면 전체는 가로로 밀리거나 튕기지 않고, 세로 튕김은 건드리지 않는다", () => {
    expect(app).toMatch(/html,\s*body\s*\{[^}]*overflow-x: clip;[^}]*overscroll-behavior-x: none;/);
    expect(app).not.toMatch(/overscroll-behavior(-y)?:/);
  });

  it("AC-3 입력 칸 밖은 글 선택과 길게 누르기 메뉴가 없고, 입력 칸은 고를 수 있다", () => {
    expect(app).toMatch(/body\s*\{[^}]*user-select: none;[^}]*-webkit-touch-callout: none;/);
    expect(app).toMatch(/input,\s*textarea,\s*\[contenteditable\]:not\(\[contenteditable="false"\]\)\s*\{[^}]*user-select: text;/);
  });

  it("AC-4 웹 빌드는 같은 경로를 규칙이 없는 빈 파일로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/nativeShell.css"]).toBe("./src/platform/nativeShell.web.css");
    expect(rules(read("src/platform/nativeShell.web.css"))).toBe("");
  });
});
