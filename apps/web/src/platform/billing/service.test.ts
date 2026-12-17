import { DANGOL_PRODUCT_ID } from "@fumineko/contracts/billing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBillingService, type StoreEntitlement, type BillingPlugin } from "./service";
import { type DangolRecorder, NOT_DANGOL } from "./types";

vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "ios" }, registerPlugin: () => ({}) }));
const reported = vi.hoisted(() => [] as Error[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: Error) => reported.push(e) }));

const owned = (productId: string, extra: Partial<StoreEntitlement> = {}): StoreEntitlement => ({ productId, isTrial: false, willRenew: true, jws: "jws", ...extra });
const product = (id: string, price: number, displayPrice: string, introFree = false) => ({ id, price, displayPrice, currencyCode: "KRW", introFree, trialEligible: true });
const PRODUCTS = [product(DANGOL_PRODUCT_ID.monthly, 4900, "₩4,900"), product(DANGOL_PRODUCT_ID.yearly, 39000, "₩39,000", true), product(DANGOL_PRODUCT_ID.lifetime, 99000, "₩99,000")];

function fakePlugin(over: Partial<BillingPlugin> = {}) {
  let listener: ((data: { entitlements: StoreEntitlement[] }) => void) | null = null;
  const plugin = {
    products: vi.fn<BillingPlugin["products"]>(async () => ({ products: PRODUCTS })),
    entitlements: vi.fn<BillingPlugin["entitlements"]>(async () => ({ entitlements: [] })),
    purchase: vi.fn<BillingPlugin["purchase"]>(async ({ id }) => ({ result: "purchased", entitlements: [owned(id)] })),
    restore: vi.fn<BillingPlugin["restore"]>(async () => ({ entitlements: [] })),
    addListener: vi.fn<BillingPlugin["addListener"]>(async (_event, cb) => {
      listener = cb;
      return { remove: async () => {} };
    }),
    ...over,
  };
  return { plugin, push: (entitlements: StoreEntitlement[]) => listener?.({ entitlements }) };
}

/** App Store의 서명 거래만 받는 기록 */
const linked = (record: (transactions: readonly string[]) => ReturnType<DangolRecorder>): DangolRecorder => (proofs) => (proofs.store === "app_store" ? record(proofs.transactions) : Promise.reject(new Error("wrong store")));

beforeEach(() => {
  reported.length = 0;
});

describe("단골 결제 입구(StoreKit 2)", () => {
  it("AC-8 상품을 연간, 월간, 평생 순서로 스토어 가격 글과 함께 주고, 체험 자격이 확인된 연간만 체험이 있다", async () => {
    const { plugin } = fakePlugin();
    await expect(createBillingService(plugin, "app_store").offers()).resolves.toEqual([
      { plan: "yearly", priceString: "₩39,000", price: 39000, currencyCode: "KRW", trial: true },
      { plan: "monthly", priceString: "₩4,900", price: 4900, currencyCode: "KRW", trial: false },
      { plan: "lifetime", priceString: "₩99,000", price: 99000, currencyCode: "KRW", trial: false },
    ]);
    expect(plugin.products).toHaveBeenCalledWith({ ids: [DANGOL_PRODUCT_ID.yearly, DANGOL_PRODUCT_ID.monthly, DANGOL_PRODUCT_ID.lifetime] });
  });

  it("AC-2 체험을 이미 썼거나 무료 체험이 없는 상품이면 체험 문장을 숨긴다", async () => {
    const used = fakePlugin({ products: vi.fn(async () => ({ products: [{ ...PRODUCTS[1]!, trialEligible: false }] })) });
    expect((await createBillingService(used.plugin, "app_store").offers())[0]?.trial).toBe(false);
    const noIntro = fakePlugin({ products: vi.fn(async () => ({ products: [{ ...PRODUCTS[1]!, introFree: false }] })) });
    expect((await createBillingService(noIntro.plugin, "app_store").offers())[0]?.trial).toBe(false);
  });

  it("스토어에 묻지 못하면 storeStatus는 단골이 아니라고 하지 않고 모름(null)이다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => Promise.reject(new Error("store down"))) });
    const billing = createBillingService(plugin, "app_store");
    await expect(billing.storeStatus()).resolves.toBeNull();
    await expect(billing.status()).resolves.toEqual(NOT_DANGOL);
  });

  it("storeStatus는 스토어가 답한 상태를 주고, 한 번 답한 뒤 묻지 못하면 마지막 답을 준다", async () => {
    const entitlements = vi.fn<BillingPlugin["entitlements"]>().mockResolvedValueOnce({ entitlements: [] }).mockRejectedValue(new Error("store down"));
    const billing = createBillingService(fakePlugin({ entitlements }).plugin, "app_store");
    await expect(billing.storeStatus()).resolves.toEqual(NOT_DANGOL);
    await expect(billing.storeStatus()).resolves.toEqual(NOT_DANGOL);
  });

  it("살 수 없는 빌드의 storeStatus는 모름(null)이다", async () => {
    await expect(createBillingService(fakePlugin().plugin, null).storeStatus()).resolves.toBeNull();
  });

  it("상품을 받지 못하면 빈 목록이고 오류를 알린다", async () => {
    const { plugin } = fakePlugin({ products: vi.fn(async () => Promise.reject(new Error("store down"))) });
    await expect(createBillingService(plugin, "app_store").offers()).resolves.toEqual([]);
    expect(reported).toHaveLength(1);
  });

  it("AC-8 사면 단골이 되고, 체험 중이면 끝나는 시각을 준다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result: "purchased" as const, entitlements: [owned(DANGOL_PRODUCT_ID.yearly, { isTrial: true, expiresAt: "2026-12-20T09:30:00Z" })] })) });
    const { outcome, status } = await createBillingService(plugin, "app_store").purchase("yearly");
    expect(outcome).toBe("purchased");
    expect(status).toEqual({ active: true, plan: "yearly", source: "store", trialEndsAt: new Date("2026-12-20T09:30:00Z"), willRenew: true, periodEndsAt: new Date("2026-12-20T09:30:00Z") });
  });

  it("AC-8 구독은 이번 기간이 끝나는 시각(갱신일)을, 평생은 null을 주고, 구독 관리는 App Store 구독 화면이다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.yearly, { expiresAt: "2027-12-19T01:00:00Z" })] })) });
    const billing = createBillingService(plugin, "app_store");
    await expect(billing.status()).resolves.toEqual({ active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date("2027-12-19T01:00:00Z") });
    expect(billing.manageUrl).toBe("https://apps.apple.com/account/subscriptions");
  });

  it("AC-8 로그인했으면 계정 id를 구매에 싣고, 로그아웃하면 싣지 않는다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, "app_store");
    await billing.identify("6f1c2d3e-0000-4000-8000-000000000001");
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly, appAccountToken: "6f1c2d3e-0000-4000-8000-000000000001" });
    await billing.identify(null);
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly });
  });

  it("AC-8 계정 id가 UUID가 아니면 구매에 싣지 않고 알린다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, "app_store");
    await billing.identify("not-a-uuid");
    await billing.purchase("monthly");
    expect(plugin.purchase).toHaveBeenLastCalledWith({ id: DANGOL_PRODUCT_ID.monthly });
    expect(reported.map((e) => e.message)).toContain("billing account id is not a UUID");
  });

  it("AC-8 결제 창을 닫으면 cancelled, 승인을 기다리면 pending이고 알리지 않는다", async () => {
    for (const result of ["cancelled", "pending"] as const) {
      const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result, entitlements: [] })) });
      await expect(createBillingService(plugin, "app_store").purchase("lifetime")).resolves.toEqual({ outcome: result, status: NOT_DANGOL });
    }
    expect(reported).toHaveLength(0);
  });

  it("AC-8 결제가 실패하면 failed이고 알린다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => Promise.reject(new Error("store"))) });
    await expect(createBillingService(plugin, "app_store").purchase("lifetime")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("AC-8 상품을 받지 못했으면 결제 창을 띄우지 않고 failed다", async () => {
    const { plugin } = fakePlugin({ products: vi.fn(async () => ({ products: [] })) });
    await expect(createBillingService(plugin, "app_store").purchase("yearly")).resolves.toMatchObject({ outcome: "failed" });
    expect(plugin.purchase).not.toHaveBeenCalled();
  });

  it("AC-8 결제는 됐는데 권한이 보이지 않으면 성공으로 보이지 않고 알린다", async () => {
    const { plugin } = fakePlugin({ purchase: vi.fn(async () => ({ result: "purchased" as const, entitlements: [] })) });
    await expect(createBillingService(plugin, "app_store").purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    expect(reported).toHaveLength(1);
  });

  it("AC-8 구매 복원은 단골 기록이 있으면 restored, 없으면 none, 실패하면 failed다", async () => {
    const found = fakePlugin({ restore: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.lifetime, { willRenew: false })] })) });
    await expect(createBillingService(found.plugin, "app_store").restore()).resolves.toEqual({ outcome: "restored", status: { active: true, plan: "lifetime", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: null } });
    await expect(createBillingService(fakePlugin().plugin, "app_store").restore()).resolves.toEqual({ outcome: "none", status: NOT_DANGOL });
    const broken = fakePlugin({ restore: vi.fn(async () => Promise.reject(new Error("net"))) });
    await expect(createBillingService(broken.plugin, "app_store").restore()).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
  });

  it("AC-8 평생과 구독 권한이 함께 있으면 평생으로 본다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly), owned(DANGOL_PRODUCT_ID.lifetime, { willRenew: false })] })) });
    await expect(createBillingService(plugin, "app_store").status()).resolves.toMatchObject({ plan: "lifetime", willRenew: false });
  });

  it("단골 상품이 아닌 권한은 단골로 보지 않는다", async () => {
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned("com.other.product")] })) });
    await expect(createBillingService(plugin, "app_store").isPro()).resolves.toBe(false);
  });

  it("AC-8 단골 여부는 현재 권한으로 묻고, 묻지 못하면 마지막으로 안 상태를 쓴다", async () => {
    const entitlements = vi.fn<BillingPlugin["entitlements"]>(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly)] }));
    const billing = createBillingService(fakePlugin({ entitlements }).plugin, "app_store");
    await expect(billing.isPro()).resolves.toBe(true);
    entitlements.mockRejectedValueOnce(new Error("offline"));
    await expect(billing.isPro()).resolves.toBe(true);
  });

  it("AC-8 단골 상태가 바뀌면(체험 끝, 환불) 듣는 쪽에 알리고, 그만 들으면 부르지 않는다", async () => {
    const { plugin, push } = fakePlugin();
    const billing = createBillingService(plugin, "app_store");
    const heard: boolean[] = [];
    const stop = billing.subscribe((s) => heard.push(s.active));
    await billing.status();
    push([owned(DANGOL_PRODUCT_ID.monthly)]);
    push([]);
    stop();
    push([owned(DANGOL_PRODUCT_ID.monthly)]);
    expect(heard).toEqual([true, false]);
  });

  it("스토어가 없으면(앱 묶음을 브라우저로 열었다) 살 수 없고 플러그인을 깨우지 않는다", async () => {
    const { plugin } = fakePlugin();
    const billing = createBillingService(plugin, null);
    expect(billing.available).toBe(false);
    expect(billing.manageUrl).toBeNull();
    await expect(billing.offers()).resolves.toEqual([]);
    await expect(billing.purchase("yearly")).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    await expect(billing.restore()).resolves.toEqual({ outcome: "failed", status: NOT_DANGOL });
    await expect(billing.isPro()).resolves.toBe(false);
    expect(plugin.products).not.toHaveBeenCalled();
    expect(plugin.addListener).not.toHaveBeenCalled();
  });

  it("AC-8 결제 버튼을 두 번 눌러도 결제 창은 한 번만 열리고 같은 결과를 받는다. 복원도 같다", async () => {
    let finish: () => void = () => {};
    const purchase = vi.fn<BillingPlugin["purchase"]>(() => new Promise((resolve) => (finish = () => resolve({ result: "purchased", entitlements: [owned(DANGOL_PRODUCT_ID.monthly)] }))));
    const { plugin } = fakePlugin({ purchase });
    const billing = createBillingService(plugin, "app_store");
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
    const addListener = vi.fn<BillingPlugin["addListener"]>().mockRejectedValueOnce(new Error("bridge")).mockResolvedValue({ remove: async () => {} });
    const billing = createBillingService(fakePlugin({ addListener }).plugin, "app_store");
    await billing.status();
    expect(reported).toHaveLength(1);
    await Promise.all([billing.status(), billing.status(), billing.restore()]);
    expect(addListener).toHaveBeenCalledTimes(2);
  });

  it("#632 AC-5 AC-9 Android는 상품과 구매 토큰을 남기고, Google Play의 이 앱 구독 화면으로 간다", async () => {
    const entitlement: StoreEntitlement = { productId: DANGOL_PRODUCT_ID.yearly, purchaseToken: "token-1", isTrial: false, willRenew: true };
    const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [entitlement] })) });
    const record = vi.fn<DangolRecorder>(async () => ["applied"]);
    const billing = createBillingService(plugin, "play");
    await billing.identify("6f1c2d3e-0000-4000-8000-000000000001", record);
    expect(record.mock.calls).toEqual([[{ store: "play", purchases: [{ productId: DANGOL_PRODUCT_ID.yearly, purchaseToken: "token-1" }] }]]);
    expect(await billing.status()).toMatchObject({ active: true, source: "store", periodEndsAt: null });
    expect(billing.manageUrl).toBe("https://play.google.com/store/account/subscriptions?package=com.fumineko.app");
  });

  describe("계정의 구매 기록", () => {
    const ME = "6f1c2d3e-0000-4000-8000-000000000001";
    const recorder = () => vi.fn(async (transactions: readonly string[]) => transactions.map(() => "applied" as const));

    it("AC-8 단골인 채 로그인하면 지금 권한의 서명 거래를 그 계정에 남긴다", async () => {
      const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.lifetime, { jws: "jws-life" })] })) });
      const record = recorder();
      await createBillingService(plugin, "app_store").identify(ME, linked(record));
      await vi.waitFor(() => expect(record).toHaveBeenCalledWith(["jws-life"]));
    });

    it("AC-8 로그인한 채 사거나 복원하면 그 거래를 남기고, 이미 보낸 거래는 다시 보내지 않는다", async () => {
      const { plugin } = fakePlugin({ restore: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-month" })] })) });
      const record = recorder();
      const billing = createBillingService(plugin, "app_store");
      await billing.identify(ME, linked(record));
      vi.mocked(plugin.purchase).mockResolvedValueOnce({ result: "purchased", entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-month" })] });
      await billing.purchase("monthly");
      await billing.restore();
      await billing.status();
      expect(record.mock.calls).toEqual([[["jws-month"]]]);
    });

    it("AC-8 앱 밖의 갱신(새 서명 거래)도 남긴다", async () => {
      const { plugin, push } = fakePlugin();
      const record = recorder();
      const billing = createBillingService(plugin, "app_store");
      await billing.identify(ME, linked(record));
      push([owned(DANGOL_PRODUCT_ID.yearly, { jws: "jws-renewed" })]);
      expect(record).toHaveBeenLastCalledWith(["jws-renewed"]);
    });

    it("AC-8 로그인하지 않았거나 로그아웃하면 남기지 않는다", async () => {
      const { plugin } = fakePlugin({
        purchase: vi.fn(async ({ id }: { id: string }) => ({ result: "purchased" as const, entitlements: [owned(id, { jws: `jws-${id}` })] })),
        entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-before-login" })] })),
      });
      const record = recorder();
      const billing = createBillingService(plugin, "app_store");
      await billing.purchase("monthly");
      expect(record).not.toHaveBeenCalled();
      await billing.identify(ME, linked(record));
      await billing.identify(null, linked(record));
      await billing.purchase("yearly");
      expect(record.mock.calls).toEqual([[["jws-before-login"]]]);
    });

    it("AC-8 남기지 못하면 알리고 다음에 다시 보낸다. 다른 계정의 구매나 받지 않은 거래는 내용 없이 종류만 알린다", async () => {
      const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-secret" })] })) });
      const record = vi.fn<(t: readonly string[]) => Promise<readonly ("applied" | "other_account")[]>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(["other_account"]);
      const billing = createBillingService(plugin, "app_store");
      await billing.identify(ME, linked(record));
      await vi.waitFor(() => expect(reported.map((e) => e.message)).toEqual(["billing record failed"]));
      await billing.status();
      await vi.waitFor(() => expect(reported.map((e) => e.message)).toEqual(["billing record failed", "billing record: other_account"]));
      expect(record).toHaveBeenCalledTimes(2);
      expect(reported.some((e) => e.message.includes("jws-secret"))).toBe(false);
    });
  });

  describe("보내는 중에 계정이 바뀌면", () => {
    const A = "6f1c2d3e-0000-4000-8000-00000000000a";
    const B = "6f1c2d3e-0000-4000-8000-00000000000b";

    it("AC-8 뒤 계정에도 지금 권한을 보내고, 앞 계정의 실패가 뒤 계정의 보낸 표시를 지우지 않는다", async () => {
      const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-1" })] })) });
      let failFirst: (e: Error) => void = () => {};
      const forA = vi.fn(() => new Promise<readonly "applied"[]>((_, reject) => (failFirst = reject)));
      const forB = vi.fn(async (t: readonly string[]) => t.map(() => "applied" as const));
      const billing = createBillingService(plugin, "app_store");
      await billing.identify(A, linked(forA));
      await billing.identify(B, linked(forB));
      expect(forB).toHaveBeenCalledWith(["jws-1"]);
      failFirst(new Error("offline"));
      await vi.waitFor(() => expect(reported).toHaveLength(1));
      await billing.status();
      expect(forB).toHaveBeenCalledTimes(1);
    });

    it("A에서 로그아웃했다 다시 A가 되어도 앞 요청의 실패가 지금 보내는 중인 거래를 다시 보내게 하지 않는다", async () => {
      const { plugin } = fakePlugin({ entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.monthly, { jws: "jws-1" })] })) });
      const rejects: ((e: Error) => void)[] = [];
      const record = vi.fn(() => new Promise<readonly "applied"[]>((_, reject) => rejects.push(reject)));
      const billing = createBillingService(plugin, "app_store");
      await billing.identify(A, linked(record));
      await billing.identify(null);
      await billing.identify(A, linked(record));
      expect(record).toHaveBeenCalledTimes(2);
      rejects[0]?.(new Error("offline"));
      await vi.waitFor(() => expect(reported).toHaveLength(1));
      await billing.status();
      expect(record).toHaveBeenCalledTimes(2);
    });
  });

  describe("앱이 켜진 채 끝나는 구독", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
      vi.setSystemTime(new Date("2026-12-14T00:00:00Z"));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("AC-8 구독이 끝나는 시각이 지나면 권한을 다시 읽어 단골이 끝났다고 알린다", async () => {
      const trial = owned(DANGOL_PRODUCT_ID.yearly, { isTrial: true, expiresAt: "2026-12-21T00:00:00Z", willRenew: false });
      const entitlements = vi.fn<BillingPlugin["entitlements"]>().mockResolvedValueOnce({ entitlements: [trial] }).mockResolvedValue({ entitlements: [] });
      const { plugin } = fakePlugin({ entitlements });
      const billing = createBillingService(plugin, "app_store");
      const seen: boolean[] = [];
      billing.subscribe((s) => seen.push(s.active));
      expect((await billing.status()).active).toBe(true);
      await vi.advanceTimersByTimeAsync(7 * 86_400_000 - 1000);
      expect(seen).toEqual([]);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(seen).toEqual([false]);
      expect(entitlements).toHaveBeenCalledTimes(2);
    });

    it("AC-8 평생이나 아주 먼 만료는 다시 읽기를 걸지 않는다", async () => {
      const { plugin } = fakePlugin({
        entitlements: vi.fn(async () => ({ entitlements: [owned(DANGOL_PRODUCT_ID.lifetime), owned(DANGOL_PRODUCT_ID.yearly, { expiresAt: "2027-12-14T00:00:00Z" })] })),
      });
      await createBillingService(plugin, "app_store").status();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
