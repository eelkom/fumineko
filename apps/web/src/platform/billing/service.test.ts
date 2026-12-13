import { DANGOL_PRODUCT_ID } from "@fumineko/contracts/billing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBillingService, type PurchasesSdk } from "./service";
import { NOT_DANGOL } from "./types";

vi.mock("@revenuecat/purchases-capacitor", () => ({ Purchases: {} }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));
const reported = vi.hoisted(() => [] as Error[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: Error) => reported.push(e) }));

type Info = Awaited<ReturnType<PurchasesSdk["getCustomerInfo"]>>["customerInfo"];
const none: Info = { entitlements: { active: {} } };
const dangol = (productIdentifier: string, extra: Partial<Info["entitlements"]["active"][string]> = {}): Info => ({
  entitlements: { active: { dangol: { isActive: true, willRenew: true, periodType: "NORMAL", expirationDate: null, productIdentifier, ...extra } } },
});
const product = (identifier: string, price: number, priceString: string, intro: number | null = null) => ({ identifier, price, priceString, currencyCode: "KRW", introPrice: intro === null ? null : { price: intro } });
const PRODUCTS = [product(DANGOL_PRODUCT_ID.monthly, 5900, "₩5,900"), product(DANGOL_PRODUCT_ID.yearly, 39000, "₩39,000", 0), product(DANGOL_PRODUCT_ID.lifetime, 99000, "₩99,000")];

function fakeSdk(over: Partial<PurchasesSdk> = {}) {
  let listener: ((info: Info) => void) | null = null;
  const sdk = {
    configure: vi.fn(async () => {}),
    getCustomerInfo: vi.fn(async () => ({ customerInfo: none })),
    getProducts: vi.fn(async () => ({ products: PRODUCTS })),
    checkTrialOrIntroductoryPriceEligibility: vi.fn(async () => ({ [DANGOL_PRODUCT_ID.yearly]: { status: 2 } })),
    purchaseStoreProduct: vi.fn(async ({ product: p }: { product: { identifier: string } }) => ({ customerInfo: dangol(p.identifier) })),
    restorePurchases: vi.fn(async () => ({ customerInfo: none })),
    logIn: vi.fn(async () => ({ customerInfo: none })),
    logOut: vi.fn(async () => ({ customerInfo: none })),
    isAnonymous: vi.fn(async () => ({ isAnonymous: false })),
    addCustomerInfoUpdateListener: vi.fn(async (cb: (info: Info) => void) => {
      listener = cb;
      return "l1";
    }),
    ...over,
  };
  return { sdk, push: (info: Info) => listener?.(info) };
}

beforeEach(() => {
  reported.length = 0;
});

describe("단골 결제 입구(RevenueCat)", () => {
  it("AC-8 상품을 연간, 월간, 평생 순서로 스토어 가격 글과 함께 주고, 체험 자격이 확인된 연간만 체험이 있다", async () => {
    const { sdk } = fakeSdk();
    const billing = createBillingService(sdk, "appl_key");
    await expect(billing.offers()).resolves.toEqual([
      { plan: "yearly", priceString: "₩39,000", price: 39000, currencyCode: "KRW", trial: true },
      { plan: "monthly", priceString: "₩5,900", price: 5900, currencyCode: "KRW", trial: false },
      { plan: "lifetime", priceString: "₩99,000", price: 99000, currencyCode: "KRW", trial: false },
    ]);
    expect(sdk.configure).toHaveBeenCalledExactlyOnceWith({ apiKey: "appl_key" });
  });

  it("AC-2 체험 자격을 모르거나 받을 수 없으면 체험 문장을 숨긴다", async () => {
    for (const status of [0, 1, 3]) {
      const { sdk } = fakeSdk({ checkTrialOrIntroductoryPriceEligibility: vi.fn(async () => ({ [DANGOL_PRODUCT_ID.yearly]: { status } })) });
      const offers = await createBillingService(sdk, "k").offers();
      expect(offers[0]?.trial).toBe(false);
    }
    const { sdk } = fakeSdk({ checkTrialOrIntroductoryPriceEligibility: vi.fn(async () => Promise.reject(new Error("offline"))) });
    expect((await createBillingService(sdk, "k").offers())[0]?.trial).toBe(false);
  });

  it("상품을 받지 못하면 빈 목록이고 오류를 알린다", async () => {
    const { sdk } = fakeSdk({ getProducts: vi.fn(async () => Promise.reject(new Error("store down"))) });
    await expect(createBillingService(sdk, "k").offers()).resolves.toEqual([]);
    expect(reported).toHaveLength(1);
  });

  it("AC-8 사면 단골이 되고, 체험 중이면 끝나는 시각을 준다", async () => {
    const { sdk } = fakeSdk({
      purchaseStoreProduct: vi.fn(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.yearly, { periodType: "TRIAL", expirationDate: "2026-12-20T09:30:00Z" }) })),
    });
    const billing = createBillingService(sdk, "k");
    const { outcome, status } = await billing.purchase("yearly");
    expect(outcome).toBe("purchased");
    expect(status).toEqual({ active: true, plan: "yearly", trialEndsAt: new Date("2026-12-20T09:30:00Z"), willRenew: true });
    expect(sdk.purchaseStoreProduct).toHaveBeenCalledWith({ product: PRODUCTS[1] });
  });

  it("AC-8 사람이 결제 창을 닫으면 cancelled이고 알리지 않는다", async () => {
    for (const error of [Object.assign(new Error("x"), { code: "1" }), Object.assign(new Error("x"), { userCancelled: true })]) {
      const { sdk } = fakeSdk({ purchaseStoreProduct: vi.fn(async () => Promise.reject(error)) });
      await expect(createBillingService(sdk, "k").purchase("monthly")).resolves.toEqual({ outcome: "cancelled", status: NOT_DANGOL });
    }
    expect(reported).toHaveLength(0);
  });

  it("AC-8 승인을 기다리면 pending, 그 밖의 실패는 failed이고 실패만 알린다", async () => {
    const pending = fakeSdk({ purchaseStoreProduct: vi.fn(async () => Promise.reject(Object.assign(new Error("x"), { code: "20" }))) });
    await expect(createBillingService(pending.sdk, "k").purchase("lifetime")).resolves.toEqual({ outcome: "pending", status: NOT_DANGOL });
    const failed = fakeSdk({ purchaseStoreProduct: vi.fn(async () => Promise.reject(Object.assign(new Error("store"), { code: "2" }))) });
    await expect(createBillingService(failed.sdk, "k").purchase("lifetime")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("AC-8 상품을 받지 못했으면 결제 창을 띄우지 않고 failed다", async () => {
    const { sdk } = fakeSdk({ getProducts: vi.fn(async () => ({ products: [] })) });
    await expect(createBillingService(sdk, "k").purchase("yearly")).resolves.toMatchObject({ outcome: "failed" });
    expect(sdk.purchaseStoreProduct).not.toHaveBeenCalled();
  });

  it("AC-8 구매 복원은 단골 기록이 있으면 restored, 없으면 none, 실패하면 failed다", async () => {
    const found = fakeSdk({ restorePurchases: vi.fn(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.lifetime, { willRenew: false }) })) });
    await expect(createBillingService(found.sdk, "k").restore()).resolves.toEqual({ outcome: "restored", status: { active: true, plan: "lifetime", trialEndsAt: null, willRenew: false } });
    await expect(createBillingService(fakeSdk().sdk, "k").restore()).resolves.toEqual({ outcome: "none", status: NOT_DANGOL });
    const broken = fakeSdk({ restorePurchases: vi.fn(async () => Promise.reject(new Error("net"))) });
    await expect(createBillingService(broken.sdk, "k").restore()).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
  });

  it("AC-8 단골 여부는 스토어 기록으로 묻고, 묻지 못하면 마지막으로 안 상태를 쓴다", async () => {
    const getCustomerInfo = vi.fn<PurchasesSdk["getCustomerInfo"]>(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.monthly) }));
    const billing = createBillingService(fakeSdk({ getCustomerInfo }).sdk, "k");
    await expect(billing.isPro()).resolves.toBe(true);
    getCustomerInfo.mockRejectedValueOnce(new Error("offline"));
    await expect(billing.isPro()).resolves.toBe(true);
  });

  it("AC-8 로그인하면 계정 id로 옮기고, 로그아웃하면 익명이 아닐 때만 기기 id로 돌아간다", async () => {
    const { sdk } = fakeSdk();
    const billing = createBillingService(sdk, "k");
    await billing.identify("6f1c2d3e-uuid");
    expect(sdk.logIn).toHaveBeenCalledWith({ appUserID: "6f1c2d3e-uuid" });
    await billing.identify(null);
    expect(sdk.logOut).toHaveBeenCalledOnce();
    vi.mocked(sdk.isAnonymous).mockResolvedValueOnce({ isAnonymous: true });
    await billing.identify(null);
    expect(sdk.logOut).toHaveBeenCalledOnce();
  });

  it("AC-8 단골 상태가 바뀌면(체험 끝, 해지) 듣는 쪽에 알리고, 그만 들으면 부르지 않는다", async () => {
    const { sdk, push } = fakeSdk();
    const billing = createBillingService(sdk, "k");
    const heard: boolean[] = [];
    const stop = billing.subscribe((s) => heard.push(s.active));
    await billing.status();
    push(dangol(DANGOL_PRODUCT_ID.monthly));
    push(none);
    stop();
    push(dangol(DANGOL_PRODUCT_ID.monthly));
    expect(heard).toEqual([true, false]);
    expect(sdk.addCustomerInfoUpdateListener).toHaveBeenCalledOnce();
  });

  it("결제 키가 없으면 살 수 없고 SDK를 깨우지 않는다", async () => {
    const { sdk } = fakeSdk();
    const billing = createBillingService(sdk, "");
    expect(billing.available).toBe(false);
    await expect(billing.offers()).resolves.toEqual([]);
    await expect(billing.purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    await expect(billing.isPro()).resolves.toBe(false);
    expect(sdk.configure).not.toHaveBeenCalled();
  });

  it("AC-8 결제 버튼을 두 번 눌러도 결제 창은 한 번만 열리고 같은 결과를 받는다. 복원도 같다", async () => {
    let finish: (value: { customerInfo: Info }) => void = () => {};
    const purchaseStoreProduct = vi.fn(() => new Promise<{ customerInfo: Info }>((resolve) => (finish = resolve)));
    const { sdk } = fakeSdk({ purchaseStoreProduct });
    const billing = createBillingService(sdk, "k");
    await billing.offers();
    const first = billing.purchase("monthly");
    const second = billing.purchase("monthly");
    await vi.waitFor(() => expect(purchaseStoreProduct).toHaveBeenCalledOnce());
    finish({ customerInfo: dangol(DANGOL_PRODUCT_ID.monthly) });
    expect(await first).toEqual(await second);
    expect((await first).outcome).toBe("purchased");
    await Promise.all([billing.restore(), billing.restore()]);
    expect(sdk.restorePurchases).toHaveBeenCalledOnce();
  });

  it("AC-8 결제는 됐는데 단골이 열리지 않으면 성공으로 보이지 않고 알린다", async () => {
    const { sdk } = fakeSdk({ purchaseStoreProduct: vi.fn(async () => ({ customerInfo: none })) });
    await expect(createBillingService(sdk, "k").purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("SDK 설정이나 상태 듣기에 실패하면 다음에 부를 때 실패한 단계부터 다시 한다", async () => {
    const configure = vi.fn<PurchasesSdk["configure"]>().mockRejectedValueOnce(new Error("boot")).mockResolvedValue(undefined);
    const addCustomerInfoUpdateListener = vi.fn<PurchasesSdk["addCustomerInfoUpdateListener"]>().mockRejectedValueOnce(new Error("bridge")).mockResolvedValue("l1");
    const getCustomerInfo = vi.fn(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.monthly) }));
    const billing = createBillingService(fakeSdk({ configure, addCustomerInfoUpdateListener, getCustomerInfo }).sdk, "k");
    await expect(billing.isPro()).resolves.toBe(false);
    await expect(billing.isPro()).resolves.toBe(false);
    await expect(billing.isPro()).resolves.toBe(true);
    expect(configure).toHaveBeenCalledTimes(2);
    expect(addCustomerInfoUpdateListener).toHaveBeenCalledTimes(2);
  });

  it("AC-8 로그아웃 뒤 곧바로 다른 계정으로 로그인해도 차례로 옮겨 새 계정에 남고, 새 계정의 단골 상태가 남는다", async () => {
    let releaseLogOut = () => {};
    const logOut = vi.fn(() => new Promise<{ customerInfo: Info }>((resolve) => (releaseLogOut = () => resolve({ customerInfo: none }))));
    const logIn = vi.fn(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.lifetime, { willRenew: false }) }));
    const { sdk } = fakeSdk({ logOut, logIn, getCustomerInfo: vi.fn(async () => ({ customerInfo: dangol(DANGOL_PRODUCT_ID.lifetime, { willRenew: false }) })) });
    const billing = createBillingService(sdk, "k");
    const out = billing.identify(null);
    const into = billing.identify("u2");
    await vi.waitFor(() => expect(logOut).toHaveBeenCalledOnce());
    expect(logIn).not.toHaveBeenCalled();
    releaseLogOut();
    await Promise.all([out, into]);
    expect(logIn).toHaveBeenCalledWith({ appUserID: "u2" });
    await expect(billing.status()).resolves.toMatchObject({ active: true, plan: "lifetime" });
  });

  it("앱이 열리자마자 여러 곳에서 함께 불러도 SDK 설정과 상태 듣기는 한 번만 건다", async () => {
    const { sdk } = fakeSdk();
    const billing = createBillingService(sdk, "k");
    await Promise.all([billing.status(), billing.offers(), billing.restore(), billing.identify("u1")]);
    expect(sdk.configure).toHaveBeenCalledOnce();
    expect(sdk.addCustomerInfoUpdateListener).toHaveBeenCalledOnce();
  });
});
