import { describe, expect, it } from "vitest";
import { DANGOL_ENTITLEMENT, DANGOL_PLANS, DANGOL_PRICES, DANGOL_PRODUCT_ID, DANGOL_TRIAL_DAYS, LAUNCH_DATE } from "../src/billing";

describe("AC-1 단골 상품과 가격", () => {
  it("AC-1 상품은 연간, 월간, 평생 셋이고 모두 단골 엔타이틀먼트 하나를 연다", () => {
    expect(DANGOL_PLANS).toEqual(["yearly", "monthly", "lifetime"]);
    expect(DANGOL_PRODUCT_ID).toEqual({
      yearly: "com.fumineko.app.dangol.yearly",
      monthly: "com.fumineko.app.dangol.monthly",
      lifetime: "com.fumineko.app.dangol.lifetime",
    });
    expect(DANGOL_ENTITLEMENT).toBe("dangol");
    expect(DANGOL_TRIAL_DAYS).toBe(7);
  });

  it("AC-1 나라별 가격이 12-12 결정 표와 같다", () => {
    expect(DANGOL_PRICES).toEqual({
      KR: { currency: "KRW", yearly: 39000, monthly: 5900, lifetime: 99000, founding: 80000 },
      JP: { currency: "JPY", yearly: 4800, monthly: 700, lifetime: 12000, founding: 9800 },
      US: { currency: "USD", yearly: 34.99, monthly: 5.99, lifetime: 89.99, founding: 74.99 },
      GB: { currency: "GBP", yearly: 29.99, monthly: 4.99, lifetime: 74.99, founding: 61.99 },
      AU: { currency: "AUD", yearly: 49.99, monthly: 8.99, lifetime: 129.99, founding: 109.99 },
      CA: { currency: "CAD", yearly: 47.99, monthly: 7.99, lifetime: 119.99, founding: 99.99 },
      EU: { currency: "EUR", yearly: 34.99, monthly: 5.99, lifetime: 89.99, founding: 74.99 },
    });
  });

  it("AC-1 창립가는 어느 나라에서나 평생 정가보다 싸고 정가에서 20% 안쪽으로만 내린다(노션 07 12-12 결정)", () => {
    for (const p of Object.values(DANGOL_PRICES)) {
      expect(p.founding).toBeLessThan(p.lifetime);
      expect(p.founding).toBeGreaterThanOrEqual(p.lifetime * 0.8);
    }
  });
});

describe("AC-10 출시 창립가 기간", () => {
  it("AC-10 출시일이 정해지기 전에는 창립가를 열 출시일이 없다", () => {
    expect(LAUNCH_DATE).toBeNull();
  });
});
