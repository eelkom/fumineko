import { DANGOL_PRODUCT_ID } from "@fumineko/contracts/billing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBillingService, type StoreEntitlement, type StoreKitPlugin } from "./service";
import { NOT_DANGOL } from "./types";

vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "ios" }, registerPlugin: () => ({}) }));
const reported = vi.hoisted(() => [] as Error[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: Error) => reported.push(e) }));

const owned = (productId: string, extra: Partial<StoreEntitlement> = {}): StoreEntitlement => ({ productId, originalId: "2000000001", isTrial: false, willRenew: true, jws: "jws", ...extra });
const product = (id: string, price: number, displayPrice: string, introFree = false) => ({ id, price, displayPrice, currencyCode: "KRW", introFree, trialEligible: true });
const PRODUCTS = [product(DANGOL_PRODUCT_ID.monthly, 5900, "₩5,900"), product(DANGOL_PRODUCT_ID.yearly, 39000, "₩39,000", true), product(DANGOL_PRODUCT_ID.lifetime, 99000, "₩99,000")];

function fakePlugin(over: Partial<StoreKitPlugin> = {}) {
  let listener: ((data: { entitlements: StoreEntitlement[] }) => void) | null = null;
  const plugin = {
    products: vi.fn<StoreKitPlugin["products"]>(async () => ({ products: PRODUCTS })),
    entitlements: vi.fn<StoreKitPlugin["entitlements"]>(async () => ({ entitlements: [] })),
    purchase: vi.fn<StoreKitPlugin["purchase"]>(async ({ id }) => ({ result: "purchased", entitlements: [owned(id)] })),
    restore: vi.fn<StoreKitPlugin["restore"]>(async () => ({ entitlements: [] })),
    addListener: vi.fn<StoreKitPlugin["addListener"]>(async (_event, cb) => {
      listener = cb;
      return { remove: async () => {} };
    }),
    ...over,
  };
  return { plugin, push: (entitlements: StoreEntitlement[]) => listener?.({ entitlements }) };
}

beforeEach(() => {
  reported.length = 0;
});

describe("단골 결제 입구(StoreKit 2)", () => {
  it("AC-8 상품을 연간, 월간, 평생 순서로 스토어 가격 글과 함께 주고, 체험 자격이 확인된 연간만 체험이 있다", async () => {
    const { plugin } = fakePlugin();
    await expect(createBillingService(plugin, true).offers()).resolves.toEqual([
      { plan: "yearly", priceString: "₩39,000", price: 39000, currencyCode: "KRW", trial: true },
      { plan: "monthly", priceString: "₩5,900", price: 5900, currencyCode: "KRW", trial: false },
      { plan: "lifetime", priceString: "₩99,000", price: 99000, currencyCode: "KRW", trial: false },
    ]);
    expect(plugin.products).toHaveBeenCalledWith({ ids: [DANGOL_PRODUCT_ID.yearly, DANGOL_PRODUCT_ID.monthly, DANGOL_PRODUCT_ID.lifetime] });
  });

  it("AC-2 체험을 이미 썼거나 무료 체험이 없는 상품이면 체험 문장을 숨긴다", async () => {
    const used = fakePlugin({ products: vi.fn(async () => ({ products: [{ ...PRODUCTS[1]!, trialEligible: false }] })) });
    expect((await createBillingService(used.plugin, true).offers())[0]?.trial).toBe(false);
    const noIntro = fakePlugin({ products: vi.fn(async () => ({ products: [{ ...PRODUCTS[1]!, introFree: false }] })) });
    expect((await createBillingService(noIntro.plugin, true).offers())[0]?.trial).toBe(false);
  });

  it("상품을 받지 못하면 빈 목록이고 오류를 알린다", async () => {
    const { plugin } = fakePlugin({ products: vi.fn(async () => Promise.reject(new Error("store down"))) });
    await expect(createBillingService(plugin, true).offers()).resolves.toEqual([]);
    expect(reported).toHaveLength(1);
  });

  it("AC-8 사면 단골이 되고, 체험 중이면 끝나는 시각을 준다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result: "purchased" as const, entitlements: [owned(DANGOL_PRODUCT_ID.yearly, { isTrial: true, expiresAt: "2026-12-20T09:30:00Z" })] })) });
    const { outcome, status } = await createBillingService(plugin, true).purchase("yearly");
    expect(outcome).toBe("purchased");
    expect(status).toEqual({ active: true, plan: "yearly", trialEndsAt: new Date("2026-12-20T09:30:00Z"), willRenew: true });
  });

  it("AC-8 로그인했으면 계정 id를 구매에 싣고, 로그아웃하면 싣지 않는다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, true);
    await billing.identify("6f1c2d3e-0000-4000-8000-000000000001");
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly, appAccountToken: "6f1c2d3e-0000-4000-8000-000000000001" });
    await billing.identify(null);
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly });
  });

  it("AC-8 계정 id가 UUID가 아니면 구매에 싣지 않고 알린다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, true);
    await billing.identify("not-a-uuid");
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly });
    expect(reported.map((e) => e.message)).toContain("billing account id is not a UUID");
  });

  it("AC-8 결제 창을 닫으면 cancelled, 승인을 기다리면 pending이고 알리지 않는다", async () => {
    for (const result of ["cancelled", "pending"] as const) {
      const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result, entitlements: [] })) });
      await expect(createBillingService(plugin, true).purchase("lifetime")).resolves.toEqual({ outcome: result, status: NOT_DANGOL });
    }
    expect(reported).toHaveLength(0);
  });

  it("AC-8 결제가 실패하면 failed이고 알린다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => Promise.reject(new Error("store"))) });
    await expect(createBillingService(plugin, true).purchase("lifetime")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("AC-8 상품을 받지 못했으면 결제 창을 띄우지 않고 failed다", async () => {
    const { plugin } = fakePlugin({ products: vi.fn(async () => ({ products: [] })) });
    await expect(createBillingService(plugin, true).purchase("yearly")).resolves.toMatchObject({ outcome: "failed" });
    expect(plugin.purchase).not.toHaveBeenCalled();
  });

  it("AC-8 결제는 됐는데 권한이 보이지 않으면 성공으로 보이지 않고 알린다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result: "purchased" as const, entitlements: [] })) });
    await expect(createBillingService(plugin, true).purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("AC-8 구매 복원은 단골 기록이 있으면 restored, 없으면 none, 실패하면 failed다", async () => {
    const found = fakePlugin({ restore: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.lifetime, { willRenew: false })] })) });
    await expect(createBillingService(found.plugin, true).restore()).resolves.toEqual({ outcome: "restored", status: { active: true, plan: "lifetime", trialEndsAt: null, willRenew: false } });
    await expect(createBillingService(fakePlugin().plugin, true).restore()).resolves.toEqual({ outcome: "none", status: NOT_DANGOL });
    const broken = fakePlugin({ restore: vi.fn(async () => Promise.reject(new Error("net"))) });
    await expect(createBillingService(broken.plugin, true).restore()).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
  });

  it("AC-8 평생과 구독 권한이 함께 있으면 평생으로 본다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly), owned(DANGOL_PRODUCT_ID.lifetime, { willRenew: false })] })) });
    await expect(createBillingService(plugin, true).status()).resolves.toMatchObject({ plan: "lifetime", willRenew: false });
  });

  it("단골 상품이 아닌 권한은 단골로 보지 않는다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned("com.other.product")] })) });
    await expect(createBillingService(plugin, true).isPro()).resolves.toBe(false);
  });

  it("AC-8 단골 여부는 현재 권한으로 묻고, 묻지 못하면 마지막으로 안 상태를 쓴다", async () => {
    const entitlements = vi.fn<StoreKitPlugin["entitlements"]>(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly)] }));
    const billing = createBillingService(fakePlugin({ entitlements }).plugin, true);
    await expect(billing.isPro()).resolves.toBe(true);
    entitlements.mockRejectedValueOnce(new Error("offline"));
    await expect(billing.isPro()).resolves.toBe(true);
  });

  it("AC-8 단골 상태가 바뀌면(체험 끝, 환불) 듣는 쪽에 알리고, 그만 들으면 부르지 않는다", async () => {
    const { plugin, push } = fakePlugin();
    const billing = createBillingService(plugin, true);
    const heard: boolean[] = [];
    const stop = billing.subscribe((s) => heard.push(s.active));
    await billing.status();
    push([owned(DANGOL_PRODUCT_ID.monthly)]);
    push([]);
    stop();
    push([owned(DANGOL_PRODUCT_ID.monthly)]);
    expect(heard).toEqual([true, false]);
  });

  it("iOS 앱이 아니면 살 수 없고 플러그인을 깨우지 않는다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, false);
    expect(billing.available).toBe(false);
    await expect(billing.offers()).resolves.toEqual([]);
    await expect(billing.purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    await expect(billing.restore()).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    await expect(billing.isPro()).resolves.toBe(false);
    expect(plugin.products).not.toHaveBeenCalled();
    expect(plugin.addListener).not.toHaveBeenCalled();
  });

  it("AC-8 결제 버튼을 두 번 눌러도 결제 창은 한 번만 열리고 같은 결과를 받는다. 복원도 같다", async () => {
    let finish: () => void = () => {};
    const purchase = vi.fn<StoreKitPlugin["purchase"]>(() => new Promise((resolve) => (finish = () => resolve({ result: "purchased", entitlements: [owned(DANGOL_PRODUCT_ID.monthly)] }))));
    const { plugin } = fakePlugin({ purchase });
    const billing = createBillingService(plugin, true);
    await billing.offers();
    const first = billing.purchase("monthly");
    const second = billing.purchase("monthly");
    await vi.waitFor(() => expect(purchase).toHaveBeenCalledOnce());
    finish();
    expect(await first).toEqual(await second);
    expect((await first).outcome).toBe("purchased");
    await Promise.all([billing.restore(), billing.restore()]);
    expect(plugin.restore).toHaveBeenCalledOnce();
  });

  it("상태 듣기에 실패하면 알리고 다음에 부를 때 다시 건다. 여러 곳에서 함께 불러도 한 번만 건다", async () => {
    const addListener = vi.fn<StoreKitPlugin["addListener"]>().mockRejectedValueOnce(new Error("bridge")).mockResolvedValue({ remove: async () => {} });
    const billing = createBillingService(fakePlugin({ addListener }).plugin, true);
    await billing.status();
    expect(reported).toHaveLength(1);
    await Promise.all([billing.status(), billing.status(), billing.restore()]);
    expect(addListener).toHaveBeenCalledTimes(2);
  });
});
