import { describe, expect, it } from "vitest";
import { alternatesFor } from "./publicPages";

describe("공개 페이지의 언어별 주소", () => {
  it("AC-2 canonical은 자기 언어 주소이고, 세 언어와 언어 없는 x-default를 낸다", () => {
    expect(alternatesFor("en", "/app")).toEqual({
      canonical: "/en/app",
      languages: { ko: "/ko/app", en: "/en/app", ja: "/ja/app", "x-default": "/app" },
    });
  });
});
