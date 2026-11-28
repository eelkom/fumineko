/**
 * Pro "후미 우표첩" 상품과 가격. 가격은 앱의 결제가 쓴다. 웹에는 결제도 가격도 없어 웹 화면은 이 가격표를 가져오지 않는다.
 * 가격은 저가안에 평생권을 앞세운다(2026-11-27 종합 평가 결정). 달러 가격은 아직 정하지 않아 영어 화면은 원화를 보인다.
 */
export const STAMP_BOOK_PLANS = ["lifetime", "yearly", "monthly"] as const;
export type StampBookPlan = (typeof STAMP_BOOK_PLANS)[number];

export const STAMP_BOOK_PRICES = {
  KRW: { lifetime: 39000, yearly: 19000, monthly: 2900 },
  JPY: { lifetime: 6800, yearly: 3000, monthly: 400 },
} as const satisfies Record<string, Record<StampBookPlan, number>>;
export type PriceCurrency = keyof typeof STAMP_BOOK_PRICES;

/** 화면 언어로 진열할 통화. 일본어는 엔, 그 밖은 원 */
export const priceCurrencyFor = (locale: string): PriceCurrency => (locale === "ja" ? "JPY" : "KRW");

/** 우표첩에 진열하는 칸. 첫 칸(이번 계절 우표)은 모두에게 무료로 열려 있고 나머지는 Pro라 잠겨 있다 */
export const STAMP_BOOK_SHELF = ["season", "moodSet", "pastSeasons", "postmarks", "seasonOutfits"] as const;
export type StampBookItem = (typeof STAMP_BOOK_SHELF)[number];
export const isFreeStampItem = (item: StampBookItem): boolean => item === "season";
