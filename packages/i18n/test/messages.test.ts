import { describe, expect, it } from "vitest";
import { ERROR_MESSAGES } from "../generated/errorMessages";
import { LOCALES, messages } from "../src";

const keys = (obj: object, prefix = ""): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();
// t.rich가 그리는 태그(<aside>{mood}</aside>). 언어마다 같은 태그를 써야 화면이 같은 모양으로 그린다
const tags = (s: string) => [...s.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort();
const at = (obj: object, path: string) =>
  path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as string;

describe("문구", () => {
  const base = keys(messages.ko).sort();

  it.each(LOCALES)("%s는 한국어와 같은 키를 모두 가진다", (locale) => {
    expect(keys(messages[locale]).sort()).toEqual(base);
  });

  it.each(LOCALES)("%s는 한국어와 같은 자리표시자와 태그를 쓰고 빈 문구가 없다", (locale) => {
    for (const key of base) {
      const text = at(messages[locale], key);
      expect(text.trim(), key).not.toBe("");
      expect(placeholders(text), key).toEqual(placeholders(at(messages.ko, key)));
      expect(tags(text), key).toEqual(tags(at(messages.ko, key)));
    }
  });

  it("문구에 em dash·en dash를 쓰지 않는다", () => {
    expect(JSON.stringify(messages)).not.toMatch(/[–—]/);
  });

  it("AC-1 문구에 가운뎃점을 쓰지 않는다", () => {
    expect(JSON.stringify(messages)).not.toContain("\u00b7");
  });

  it.each(LOCALES)("%s의 한 줄 질문 순서가 한국어와 같다", (locale) => {
    expect(Object.keys(messages[locale].prompts)).toEqual(Object.keys(messages.ko.prompts));
  });

  it("오류 화면 묶음이 각 언어의 error 문구와 같다(pnpm gen을 돌렸는지)", () => {
    expect(ERROR_MESSAGES).toEqual(Object.fromEntries(LOCALES.map((locale) => [locale, messages[locale].error])));
  });
});
