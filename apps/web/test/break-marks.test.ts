import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

it("일본어 줄바꿈 표시(U+200B)는 눈에 보이게 문구 파일에 이스케이프로 적는다. 보이지 않는 글자로 두면 고치다 지우기 쉽다", () => {
  const file = readFileSync(join(import.meta.dirname, "../../../packages/i18n/messages/ja.json"), "utf8");
  expect(file).not.toContain("\u200b");
  expect(file).toContain("\\u200b");
});
