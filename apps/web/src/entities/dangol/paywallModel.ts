import { DANGOL_TRIAL_DAYS } from "@fumineko/contracts/billing";
import type { DangolOffer, DangolStatus } from "@/platform/billing/types";

/** 고를 수 있는 구독 칸. 처음에는 아무것도 고르지 않는다. 평생은 칸이 아니라 바로 결제하는 링크다 */
export type PickedPlan = "yearly" | "monthly" | null;

/** 단골이 된 순간. 성공 창이 체험이면 끝나는 날과 연간 가격을 말한다 */
export type Purchased = { status: DangolStatus; offer: DangolOffer };

type Text = { key: string; values?: Record<string, string | number> };

const offerOf = (offers: readonly DangolOffer[], plan: DangolOffer["plan"]) => offers.find((o) => o.plan === plan) ?? null;

/** 결제 버튼 말. 고르기 전에는 고르라는 말이고 누를 수 없다 */
export function ctaOf(picked: PickedPlan, offers: readonly DangolOffer[]): Text & { enabled: boolean } {
  const offer = picked ? offerOf(offers, picked) : null;
  if (!offer) return { key: "cta.pick", enabled: false };
  if (offer.plan === "yearly" && offer.trial) return { key: "cta.trial", values: { days: DANGOL_TRIAL_DAYS }, enabled: true };
  return { key: `cta.${offer.plan}`, values: { price: offer.priceString }, enabled: true };
}

/** 버튼 아래 필수 안내. 고른 요금제를 말하고, 고르기 전에는 연간을 말한다 */
export function notesOf(picked: PickedPlan, offers: readonly DangolOffer[]): Text | null {
  const shown = picked ?? "yearly";
  const offer = offerOf(offers, shown);
  if (!offer) return null;
  if (offer.plan === "yearly" && offer.trial) return { key: "notes.trial", values: { days: DANGOL_TRIAL_DAYS, price: offer.priceString } };
  return { key: `notes.${offer.plan}`, values: { price: offer.priceString } };
}

/**
 * 연간 가격을 한 달로 나눈 값을 스토어 가격 글과 같은 모양으로 적는다. 스토어 글의 숫자 자리만 바꾸므로
 * 통화 기호의 자리("39,000원", "₩39,000", "34,99 €"), 자릿점, 소수점이 스토어와 같다. 값은 그 글의 소수 자리에서 반올림한다
 */
export function perMonthOf(offer: DangolOffer): string {
  const number = /\d[\d.,\s\u00a0\u202f']*\d|\d/.exec(offer.priceString);
  if (!number) return offer.priceString;
  const text = number[0];
  const decimal = /[.,](\d{1,2})$/.exec(text);
  const digits = decimal ? decimal[1]!.length : 0;
  const group = /\d([.,\s\u00a0\u202f'])\d{3}(?!\d)/.exec(decimal ? text.slice(0, -decimal[0].length) : text)?.[1] ?? "";
  const unit = 10 ** digits;
  const value = Math.round((offer.price / 12) * unit);
  const whole = String(Math.floor(value / unit)).replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const fraction = digits ? decimal![0][0] + String(value % unit).padStart(digits, "0") : "";
  return offer.priceString.replace(text, whole + fraction);
}
