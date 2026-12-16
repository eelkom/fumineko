import { DANGOL_TRIAL_DAYS } from "@fumineko/contracts/billing";
import type { DangolOffer, DangolStatus } from "@/platform/billing/types";

/** 고를 수 있는 구독 칸. 구독 상품이 없으면 null이다. 평생은 칸이 아니라 바로 결제하는 링크다 */
export type PickedPlan = "yearly" | "monthly" | null;

/** 단골이 된 순간. 성공 창이 체험이면 끝나는 날과 연간 가격을 말한다 */
export type Purchased = { status: DangolStatus; offer: DangolOffer };

type Text = { key: string; values?: Record<string, string | number> };

const offerOf = (offers: readonly DangolOffer[], plan: DangolOffer["plan"]) => offers.find((o) => o.plan === plan) ?? null;

/** 화면을 열 때 골라 두는 칸. 연간이고, 연간이 없으면 월간이다 */
export function firstPick(offers: readonly DangolOffer[]): PickedPlan {
  return (["yearly", "monthly"] as const).find((plan) => offerOf(offers, plan)) ?? null;
}

/** 결제 버튼 말. 고를 구독이 없으면 고르라는 말이고 누를 수 없다 */
export function ctaOf(picked: PickedPlan, offers: readonly DangolOffer[]): Text & { enabled: boolean } {
  const offer = picked ? offerOf(offers, picked) : null;
  if (!offer) return { key: "cta.pick", enabled: false };
  if (offer.plan === "yearly" && offer.trial) return { key: "cta.trial", values: { days: DANGOL_TRIAL_DAYS }, enabled: true };
  return { key: `cta.${offer.plan}`, values: { price: offer.priceString }, enabled: true };
}

/** 버튼 아래 필수 안내. 고른 요금제를 말한다 */
export function notesOf(picked: PickedPlan, offers: readonly DangolOffer[]): Text | null {
  const offer = picked ? offerOf(offers, picked) : null;
  if (!offer) return null;
  if (offer.plan === "yearly" && offer.trial) return { key: "notes.trial", values: { days: DANGOL_TRIAL_DAYS, price: offer.priceString } };
  return { key: `notes.${offer.plan}`, values: { price: offer.priceString } };
}

/** App Store 표시 가격이 세금을 뺀 값인 미국과 캐나다의 통화. 달러로 파는 다른 나라도 있어 안내는 더해질 수 있다고만 말한다 */
const TAX_ADDED_CURRENCIES: readonly string[] = ["USD", "CAD"];

/** 필수 안내 끝의 세금 문장. 고른 언어가 아니라 스토어 나라를 따르도록 가격의 통화로 정한다 */
export function taxOf(currencyCode: string): "tax.added" | "tax.included" {
  return TAX_ADDED_CURRENCIES.includes(currencyCode) ? "tax.added" : "tax.included";
}

/**
 * 연간 가격을 한 달로 나눈 값을 스토어 가격 글과 같은 모양으로 적는다. 스토어 글의 숫자 자리만 바꾸므로
 * 통화 기호의 자리("39,000원", "₩39,000", "34,99 €"), 자릿점, 소수점이 스토어와 같다. 값은 그 글의 소수 자리에서 반올림한다.
 * 나누는 값도 가격 글에서 읽는다. 사용자가 보는 금액이 기준이고, 스토어의 숫자 값은 환경에 따라 단위가 어긋난다(StoreKit 시험 환경은 ₩39,000을 39로 준다)
 */
export function perMonthOf(offer: DangolOffer): string {
  const number = /\d[\d.,\s\u00a0\u202f'\u2019]*\d|\d/.exec(offer.priceString);
  if (!number) return offer.priceString;
  const text = number[0];
  const decimal = /[.,](\d{1,2})$/.exec(text);
  const digits = decimal ? decimal[1]!.length : 0;
  const integer = decimal ? text.slice(0, -decimal[0].length) : text;
  const group = /\d([.,\s\u00a0\u202f'\u2019])\d{3}(?!\d)/.exec(integer)?.[1] ?? "";
  const unit = 10 ** digits;
  const minor = Number(integer.replace(/\D/g, "")) * unit + (decimal ? Number(decimal[1]!.padEnd(digits, "0")) : 0);
  const value = Math.round(minor / 12);
  const whole = String(Math.floor(value / unit)).replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const fraction = digits ? decimal![0][0] + String(value % unit).padStart(digits, "0") : "";
  return offer.priceString.replace(text, whole + fraction);
}
