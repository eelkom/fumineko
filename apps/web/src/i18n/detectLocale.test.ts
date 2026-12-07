import { describe, expect, it } from "vitest";
import { pickLocale } from "./detectLocale";

describe("AC-1 언어 없는 주소의 언어", () => {
  it("AC-1 고른 언어(쿠키)가 브라우저 언어보다 앞선다", () => {
    expect(pickLocale("en", "ja-JP,ja;q=0.9")).toBe("en");
  });

  it("AC-1 브라우저 언어는 지역을 떼고 맞춘다", () => {
    expect(pickLocale(undefined, "ja-JP")).toBe("ja");
    expect(pickLocale(undefined, "en-US,en;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "KO")).toBe("ko");
  });

  it("AC-1 q값이 높은 순으로 지원하는 첫 언어를 고른다", () => {
    expect(pickLocale(undefined, "fr-FR,fr;q=0.9,ja;q=0.8,en;q=0.7")).toBe("ja");
    expect(pickLocale(undefined, "en;q=0.5, ja;q=0.9")).toBe("ja");
    expect(pickLocale(undefined, "en, ja")).toBe("en");
    expect(pickLocale(undefined, "ja;q=0, en;q=0.1")).toBe("en");
  });

  it("AC-1 없거나 지원하지 않거나 잘못된 값이면 영어다", () => {
    expect(pickLocale(undefined, null)).toBe("en");
    expect(pickLocale(undefined, "")).toBe("en");
    expect(pickLocale(undefined, "*")).toBe("en");
    expect(pickLocale(undefined, "zh-CN,zh;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "fr-FR, de;q=0.8, *;q=0.1")).toBe("en");
    expect(pickLocale("fr", "fr")).toBe("en");
    expect(pickLocale("xx", "ja")).toBe("ja");
  });

  it("AC-1 지원하지 않는 언어 뒤에 지원 언어가 있으면 그 언어다", () => {
    expect(pickLocale(undefined, "zh-CN,zh;q=0.9,ja;q=0.8")).toBe("ja");
  });
});
