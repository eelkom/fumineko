import { describe, expect, it } from "vitest";
import { endsWithConsonant } from "./koParticle";

describe("endsWithConsonant", () => {
  it("한글 끝 글자의 받침을 본다", () => {
    expect(endsWithConsonant("후미")).toBe(false);
    expect(endsWithConsonant("단팥")).toBe(true);
    expect(endsWithConsonant("소바")).toBe(false);
  });
  it("한글이 아니거나 비었으면 받침이 없는 것으로 본다", () => {
    expect(endsWithConsonant("Fumi")).toBe(false);
    expect(endsWithConsonant("")).toBe(false);
  });
});
