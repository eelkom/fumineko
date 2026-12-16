import { describe, expect, it } from "vitest";
import type { DangolOffer } from "@/platform/billing/types";
import { ctaOf, firstPick, notesOf, perMonthOf, taxOf } from "./paywallModel";

const yearly = (trial: boolean): DangolOffer => ({ plan: "yearly", priceString: "₩39,000", price: 39000, currencyCode: "KRW", trial });
const monthly: DangolOffer = { plan: "monthly", priceString: "₩4,900", price: 4900, currencyCode: "KRW", trial: false };

describe("결제 칸의 버튼 말과 필수 안내", () => {
  it("AC-2 처음에는 연간을 고르고, 연간이 없으면 월간을, 구독 상품이 없으면 아무것도 고르지 않는다", () => {
    const lifetime: DangolOffer = { plan: "lifetime", priceString: "₩99,000", price: 99000, currencyCode: "KRW", trial: false };
    expect(firstPick([monthly, yearly(true), lifetime])).toBe("yearly");
    expect(firstPick([lifetime, monthly])).toBe("monthly");
    expect(firstPick([lifetime])).toBeNull();
    expect(firstPick([])).toBeNull();
  });

  it("AC-2 연간을 고르면 버튼이 7일 무료로 시작하기로 바뀐다", () => {
    expect(ctaOf("yearly", [yearly(true), monthly])).toEqual({ key: "cta.trial", values: { days: 7 }, enabled: true });
  });

  it("AC-3 체험 자격이 없으면 체험 문장 없이 연간 가격으로 바로 시작한다고 알린다", () => {
    expect(ctaOf("yearly", [yearly(false), monthly])).toEqual({ key: "cta.yearly", values: { price: "₩39,000" }, enabled: true });
    expect(notesOf("yearly", [yearly(false), monthly])).toEqual({ key: "notes.yearly", values: { price: "₩39,000" } });
  });

  it("AC-2 월간을 고르면 월간 가격으로 시작하고 안내도 월간을 말한다", () => {
    expect(ctaOf("monthly", [yearly(true), monthly])).toEqual({ key: "cta.monthly", values: { price: "₩4,900" }, enabled: true });
    expect(notesOf("monthly", [yearly(true), monthly])).toEqual({ key: "notes.monthly", values: { price: "₩4,900" } });
    expect(notesOf("yearly", [yearly(true), monthly])).toEqual({ key: "notes.trial", values: { days: 7, price: "₩39,000" } });
  });

  it("상품을 받지 못했으면 버튼을 누를 수 없고 안내가 없다", () => {
    expect(ctaOf("yearly", [])).toEqual({ key: "cta.pick", enabled: false });
    expect(notesOf(null, [])).toBeNull();
  });
});

describe("세금 안내", () => {
  it("AC-3 표시 가격이 세금을 뺀 값인 미국과 캐나다 통화는 더해질 수 있다고, 나머지는 포함이라고 한다", () => {
    expect(["USD", "CAD"].map(taxOf)).toEqual(["tax.added", "tax.added"]);
    expect(["KRW", "JPY", "EUR", "GBP", "AUD"].map(taxOf)).toEqual(Array(5).fill("tax.included"));
  });
});

describe("연간의 한 달 값", () => {
  const yearlyAt = (priceString: string, price: number, currencyCode: string): DangolOffer => ({ plan: "yearly", priceString, price, currencyCode, trial: true });

  it("AC-2 한국 39,000원은 한 달 3,250원꼴로, 스토어 글의 통화 자리를 그대로 둔다", () => {
    expect(perMonthOf(yearlyAt("39,000원", 39000, "KRW"))).toBe("3,250원");
    expect(perMonthOf(yearlyAt("₩39,000", 39000, "KRW"))).toBe("₩3,250");
    expect(perMonthOf(yearlyAt("¥3,900", 3900, "JPY"))).toBe("¥325");
  });

  it("AC-2 소수 자리가 있는 통화는 그 자리에서 반올림하고 그 나라의 소수점과 자릿점을 쓴다", () => {
    expect(perMonthOf(yearlyAt("$34.99", 34.99, "USD"))).toBe("$2.92");
    expect(perMonthOf(yearlyAt("34,99 €", 34.99, "EUR"))).toBe("2,92 €");
    expect(perMonthOf(yearlyAt("$1,234.56", 1234.56, "USD"))).toBe("$102.88");
    expect(perMonthOf(yearlyAt("1.234,56 €", 1234.56, "EUR"))).toBe("102,88 €");
    expect(perMonthOf(yearlyAt("A$54.99", 54.99, "AUD"))).toBe("A$4.58");
  });

  it("AC-2 스토어가 준 숫자 값이 가격 글과 어긋나도(StoreKit 시험 환경은 ₩39,000을 39로 준다) 사용자가 보는 가격 글로 나눈다", () => {
    expect(perMonthOf(yearlyAt("₩39,000", 39, "KRW"))).toBe("₩3,250");
    expect(perMonthOf(yearlyAt("¥3,900", 3.9, "JPY"))).toBe("¥325");
    expect(perMonthOf(yearlyAt("1.234,56 €", 0, "EUR"))).toBe("102,88 €");
    expect(perMonthOf(yearlyAt("CHF 1'234.50", 0, "CHF"))).toBe("CHF 102.88");
    expect(perMonthOf(yearlyAt("CHF 1’234.50", 0, "CHF"))).toBe("CHF 102.88");
  });

  it("숫자가 없는 가격 글은 그대로 둔다", () => {
    expect(perMonthOf(yearlyAt("free", 0, "USD"))).toBe("free");
  });
});
