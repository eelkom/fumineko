import { DANGOL_PRODUCT_ID, type DangolPlan } from "@fumineko/contracts/billing";
import { beforeEach, describe, expect, it } from "vitest";
import { accountStatusAt, keptPurchases, playRecordOf } from "./accountDangol";
import { type AccountPurchase, NOT_DANGOL } from "./types";

const at = (iso: string) => Date.parse(iso);
const bought = (plan: DangolPlan, over: Partial<AccountPurchase> = {}): AccountPurchase => ({
  store: "play",
  productId: DANGOL_PRODUCT_ID[plan],
  environment: "Production",
  purchasedAt: "2026-12-17T00:00:00Z",
  expiresAt: plan === "lifetime" ? null : "2027-01-17T00:00:00Z",
  revokedAt: null,
  trialUsed: false,
  ...over,
});
const statusAt = (rows: AccountPurchase[], when: string, checkedAt = when) => accountStatusAt({ userId: "me", checkedAt: at(checkedAt), rows }, at(when));

describe("계정 기록으로 여는 단골", () => {
  beforeEach(() => localStorage.clear());

  it("#632 AC-8 구독은 만료 뒤 24시간까지 단골이고, 이어지는지는 모른다", () => {
    const open = { active: true, plan: "monthly", source: "account", trialEndsAt: null, willRenew: null, periodEndsAt: new Date("2027-01-18T00:00:00Z") };
    expect(statusAt([bought("monthly")], "2027-01-17T23:59:59Z")).toEqual(open);
    expect(statusAt([bought("monthly")], "2027-01-18T00:00:00Z")).toEqual(NOT_DANGOL);
  });

  it("#632 AC-7 환불, 시험 구매, 모르는 상품은 단골이 아니고, App Store 구매와 평생은 단골이다", () => {
    const now = "2026-12-20T00:00:00Z";
    for (const over of [{ revokedAt: now }, { environment: "Sandbox" }, { productId: "other" }]) expect(statusAt([bought("lifetime", over)], now)).toEqual(NOT_DANGOL);
    expect(statusAt([bought("lifetime", { store: "app_store" }), bought("yearly")], now)).toMatchObject({ plan: "lifetime", periodEndsAt: null });
  });

  it("#632 AC-7 확인한 지 30일까지만 쓴다. 평생도 같다", () => {
    expect(statusAt([bought("lifetime")], "2027-01-15T23:59:59Z", "2026-12-17T00:00:00Z").active).toBe(true);
    expect(statusAt([bought("lifetime")], "2027-01-16T00:00:00Z", "2026-12-17T00:00:00Z")).toEqual(NOT_DANGOL);
  });

  it("지금 기간이 체험 길이일 때만 체험 중이다. 체험을 쓴 뒤 결제된 구독은 체험이 아니다", () => {
    const trial = bought("yearly", { trialUsed: true, expiresAt: "2026-12-24T00:00:00Z" });
    expect(statusAt([trial], "2026-12-20T00:00:00Z").trialEndsAt).toEqual(new Date("2026-12-24T00:00:00Z"));
    expect(statusAt([{ ...trial, expiresAt: "2027-12-24T00:00:00Z" }], "2026-12-30T00:00:00Z").trialEndsAt).toBeNull();
  });

  it("같은 요금제가 두 스토어에 있으면 늦게 끝나는 것을 쓴다", () => {
    const rows = [bought("monthly"), bought("monthly", { store: "app_store", expiresAt: "2027-01-30T00:00:00Z" })];
    expect(statusAt(rows, "2026-12-20T00:00:00Z").periodEndsAt).toEqual(new Date("2027-01-31T00:00:00Z"));
  });

  it("#632 AC-9 Play 구매의 만료는 같은 상품의 Play 기록에서, 아직 지나지 않았을 때만 찾는다", () => {
    const now = at("2026-12-20T00:00:00Z");
    const id = DANGOL_PRODUCT_ID.monthly;
    expect(playRecordOf([bought("monthly")], id, now)).toEqual(bought("monthly"));
    for (const over of [{ store: "app_store" as const }, { expiresAt: "2026-12-19T00:00:00Z" }, { revokedAt: "2026-12-19T00:00:00Z" }, { productId: "other" }]) {
      expect(playRecordOf([bought("monthly", over)], id, now)).toBeNull();
    }
    const resubscribed = bought("monthly", { expiresAt: "2027-02-01T00:00:00Z" });
    expect(playRecordOf([bought("monthly"), resubscribed], id, now)).toEqual(resubscribed);
  });

  it("기기에 둔 기록을 그대로 읽고, 모양이 다르면 버린다", () => {
    const checked = { userId: "me", checkedAt: 1, rows: [bought("yearly")] };
    keptPurchases.save(checked);
    expect(keptPurchases.load()).toEqual(checked);
    for (const broken of ["{", "null", "[]", '{"userId":"me","checkedAt":1,"rows":[{}]}', '{"userId":"me","checkedAt":1,"rows":[null]}']) {
      localStorage.setItem("app-device:dangol-account", broken);
      expect(keptPurchases.load()).toBeNull();
    }
    keptPurchases.clear();
    expect(keptPurchases.load()).toBeNull();
  });
});
