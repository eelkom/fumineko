import { describe, expect, it } from "vitest";
import { DANGOL_PLANS, DANGOL_PRODUCT_ID } from "../src/billing";
import { APP_STORE_NOTIFICATIONS_FUNCTION, DANGOL_TRANSACTION_RESULTS, DANGOL_TRANSACTIONS_FUNCTION, DANGOL_TRANSACTIONS_MAX, PLAY_NOTIFICATIONS_FUNCTION, PLAY_PRODUCT_KINDS, PLAY_PURCHASES_FUNCTION } from "../src/dangolPurchase";

describe("AC-8 단골 구매 기록 함수 계약", () => {
  it("AC-8 함수 이름은 infra/supabase/functions의 폴더 이름과 같다", () => {
    expect(DANGOL_TRANSACTIONS_FUNCTION).toBe("dangol-transactions");
    expect(APP_STORE_NOTIFICATIONS_FUNCTION).toBe("app-store-notifications");
    expect(PLAY_PURCHASES_FUNCTION).toBe("play-purchases");
    expect(PLAY_NOTIFICATIONS_FUNCTION).toBe("play-notifications");
  });

  it("AC-8 한 번에 보낼 수 있는 거래 수는 상품을 모두 가진 사람의 현재 권한보다 많다", () => {
    expect(DANGOL_TRANSACTIONS_MAX).toBeGreaterThanOrEqual(DANGOL_PLANS.length);
  });

  it("AC-8 거래 결과는 남김, 이미 있음, 다른 계정, 맞지 않음 넷이다", () => {
    expect(DANGOL_TRANSACTION_RESULTS).toEqual(["applied", "stale", "other_account", "invalid"]);
  });

  it("#632 AC-5 Play에서 파는 상품은 계약의 상품 셋이고 평생만 한 번 사는 상품이다", () => {
    expect(PLAY_PRODUCT_KINDS).toEqual({ [DANGOL_PRODUCT_ID.yearly]: "subscription", [DANGOL_PRODUCT_ID.monthly]: "subscription", [DANGOL_PRODUCT_ID.lifetime]: "product" });
  });
});
