import { describe, expect, it } from "vitest";
import { isFreeStampItem, priceCurrencyFor, STAMP_BOOK_PRICES, STAMP_BOOK_SHELF } from "../src";

describe("후미 우표첩 상품", () => {
  it("AC-3 평생, 연, 월 가격이 원과 엔으로 정해져 있다(2026-11-27 결정)", () => {
    expect(STAMP_BOOK_PRICES).toEqual({
      KRW: { lifetime: 39000, yearly: 19000, monthly: 2900 },
      JPY: { lifetime: 6800, yearly: 3000, monthly: 400 },
    });
  });

  it("AC-3 일본어 화면은 엔, 한국어와 영어 화면은 원으로 진열한다", () => {
    expect(["ko", "en", "ja"].map(priceCurrencyFor)).toEqual(["KRW", "KRW", "JPY"]);
  });

  it("AC-3 이번 계절 우표 한 칸만 열려 있고 나머지 칸은 잠겨 있다", () => {
    expect(STAMP_BOOK_SHELF.filter(isFreeStampItem)).toEqual(["season"]);
    expect(STAMP_BOOK_SHELF).toHaveLength(5);
  });
});
