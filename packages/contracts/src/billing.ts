import type { LocalDate } from "@fumineko/domain";

/**
 * 단골 결제 상품. 결제는 앱(App Store)에서만 받고, 셋 모두 RevenueCat 엔타이틀먼트 `dangol` 하나를 연다.
 * 상품 ID는 App Store Connect와 RevenueCat에 같은 값으로 만든다. 연간에만 7일 무료 체험(소개 혜택)이 있다
 */
export const DANGOL_PLANS = ["yearly", "monthly", "lifetime"] as const;
export type DangolPlan = (typeof DANGOL_PLANS)[number];

export const DANGOL_PRODUCT_ID = {
  yearly: "com.fumineko.app.dangol.yearly",
  monthly: "com.fumineko.app.dangol.monthly",
  lifetime: "com.fumineko.app.dangol.lifetime",
} as const satisfies Record<DangolPlan, string>;

export const DANGOL_ENTITLEMENT = "dangol";
export const DANGOL_TRIAL_DAYS = 7;

/** 가격을 직접 정한 나라와 지역. 그 밖의 나라는 미국 가격에서 App Store Connect가 제안한 값이다 */
export type PriceRegion = "KR" | "JP" | "US" | "GB" | "AU" | "CA" | "EU";

/**
 * App Store Connect에 넣는 나라별 가격(세금 포함, 그 통화의 단위). 화면에는 스토어가 주는 현지 가격 글을 쓰고,
 * 이 표는 상품 설정과 테스트의 기준이다. founding은 출시 첫 14일의 평생 창립가다
 */
export const DANGOL_PRICES = {
  KR: { currency: "KRW", yearly: 39000, monthly: 5900, lifetime: 99000, founding: 80000 },
  JP: { currency: "JPY", yearly: 4800, monthly: 700, lifetime: 12000, founding: 9800 },
  US: { currency: "USD", yearly: 34.99, monthly: 5.99, lifetime: 89.99, founding: 74.99 },
  GB: { currency: "GBP", yearly: 29.99, monthly: 4.99, lifetime: 74.99, founding: 61.99 },
  AU: { currency: "AUD", yearly: 49.99, monthly: 8.99, lifetime: 129.99, founding: 109.99 },
  CA: { currency: "CAD", yearly: 47.99, monthly: 7.99, lifetime: 119.99, founding: 99.99 },
  EU: { currency: "EUR", yearly: 34.99, monthly: 5.99, lifetime: 89.99, founding: 74.99 },
} as const satisfies Record<PriceRegion, { currency: string } & Record<DangolPlan | "founding", number>>;

/**
 * 앱 출시일(기기 로컬 날짜). 정해지면 이 한 줄만 바꾼다. 그 전에는 창립가 문구를 보이지 않는다.
 * 창립가 기간 규칙은 `@fumineko/domain`의 isFoundingOpen이고, 실제 결제 금액은 App Store Connect의 평생 상품 가격 예약(출시일 창립가, 15일째 정가)이 정한다
 */
export const LAUNCH_DATE: LocalDate | null = null;
