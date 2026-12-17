import { DANGOL_PRODUCT_ID, type DangolPlan } from "@fumineko/contracts/billing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BillingPlugin, createBillingService, type StoreEntitlement } from "./service";
import type { AccountPurchase, DangolAccount } from "./types";

vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "android" }, registerPlugin: () => ({}) }));
const reported = vi.hoisted(() => [] as Error[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: Error) => reported.push(e) }));

const ME = "6f1c2d3e-0000-4000-8000-000000000001";
const OTHER = "6f1c2d3e-0000-4000-8000-000000000002";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** 이 기기의 Play 구매. 끝나는 시각은 없다 */
const played = (plan: DangolPlan, over: Partial<StoreEntitlement> = {}): StoreEntitlement => ({ productId: DANGOL_PRODUCT_ID[plan], purchaseToken: `token-${plan}`, isTrial: false, willRenew: true, ...over });
/** 계정에 남은 구매. 기본은 iPhone에서 산 연간이다 */
const row = (over: Partial<AccountPurchase> = {}): AccountPurchase => ({
  store: "app_store",
  productId: DANGOL_PRODUCT_ID.yearly,
  environment: "Production",
  purchasedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2027-12-01T00:00:00Z",
  revokedAt: null,
  trialUsed: true,
  ...over,
});

function setup({ owned = [] as StoreEntitlement[], rows = [] as AccountPurchase[] } = {}) {
  const plugin = {
    products: vi.fn<BillingPlugin["products"]>(async () => ({ products: [{ id: DANGOL_PRODUCT_ID.monthly, price: 4900, displayPrice: "₩4,900", currencyCode: "KRW", introFree: false, trialEligible: false }] })),
    entitlements: vi.fn<BillingPlugin["entitlements"]>(async () => ({ entitlements: owned })),
    purchase: vi.fn<BillingPlugin["purchase"]>(async () => ({ result: "purchased", entitlements: [played("monthly")] })),
    restore: vi.fn<BillingPlugin["restore"]>(async () => ({ entitlements: owned })),
    addListener: vi.fn<BillingPlugin["addListener"]>(async () => ({ remove: async () => {} })),
  };
  const account = {
    record: vi.fn<DangolAccount["record"]>(async () => ["applied"]),
    read: vi.fn<DangolAccount["read"]>(async () => rows),
  };
  return { plugin, account, launch: () => createBillingService(plugin, "play") };
}

beforeEach(() => {
  reported.length = 0;
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date("2026-12-17T00:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("계정 기록과 잇는 단골(Android)", () => {
  it("#632 AC-7 로그인하면 iPhone에서 산 단골이 열리고 듣는 쪽에 알린다. 로그아웃하면 기기의 구매만 본다", async () => {
    const { account, launch } = setup({ rows: [row()] });
    const billing = launch();
    const heard: (string | null)[] = [];
    billing.subscribe((s) => heard.push(s.source));
    expect((await billing.status()).active).toBe(false);
    await billing.identify(ME, account);
    await vi.waitFor(() => expect(heard).toEqual(["account"]));
    expect(await billing.status()).toMatchObject({ active: true, plan: "yearly", source: "account", willRenew: null });
    await billing.identify(null);
    expect(heard).toEqual(["account", null]);
    expect((await billing.status()).active).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("#632 AC-7 다시 열면 로그인을 확인하기 전에도, 인터넷이 없어도 30일까지 단골이다", async () => {
    const { account, launch } = setup({ rows: [row()] });
    await launch().identify(ME, account);
    await vi.waitFor(() => expect(localStorage.length).toBe(1));
    account.read.mockRejectedValue(new Error("offline"));
    vi.setSystemTime(Date.now() + 29 * DAY);
    const reopened = launch();
    expect((await reopened.status()).source).toBe("account");
    await reopened.identify(ME, account);
    await vi.waitFor(() => expect(reported.map((e) => e.message)).toEqual(["billing account failed"]));
    expect((await reopened.status()).source).toBe("account");
    vi.setSystemTime(Date.now() + DAY);
    expect((await launch().status()).active).toBe(false);
  });

  it("#632 AC-7 다른 계정으로 로그인하면 앞 계정의 기록을 쓰지 않고 지운다. 늦게 온 앞 계정의 답도 버린다", async () => {
    const { launch } = setup();
    const billing = launch();
    let answer: (rows: AccountPurchase[]) => void = () => {};
    const first: DangolAccount = { record: async () => [], read: () => new Promise((resolve) => (answer = resolve)) };
    await billing.identify(ME, first);
    await billing.identify(OTHER, { record: async () => [], read: async () => [] });
    answer([row()]);
    await vi.waitFor(() => expect(localStorage.getItem("app-device:dangol-account")).toContain(OTHER));
    expect((await billing.status()).active).toBe(false);
  });

  it("#632 AC-5 산 구매는 상품과 구매 토큰으로 남기고 계정 id를 싣는다", async () => {
    const { plugin, account, launch } = setup();
    const billing = launch();
    await billing.identify(ME, account);
    await expect(billing.purchase("monthly")).resolves.toMatchObject({ outcome: "purchased", status: { source: "store", periodEndsAt: null } });
    expect(plugin.purchase).toHaveBeenCalledWith({ id: DANGOL_PRODUCT_ID.monthly, appAccountToken: ME });
    expect(account.record.mock.calls).toEqual([[{ store: "play", purchases: [{ productId: DANGOL_PRODUCT_ID.monthly, purchaseToken: "token-monthly" }] }]]);
  });

  it("#632 AC-8 AC-9 기기의 구매가 계정 기록보다 먼저이고, 끝나는 시각은 서버가 확인한 Play 기록에서 채운다", async () => {
    const rows = [row({ productId: DANGOL_PRODUCT_ID.lifetime, expiresAt: null }), row({ store: "play", productId: DANGOL_PRODUCT_ID.monthly, expiresAt: "2027-01-16T00:00:00Z" })];
    const { account, launch } = setup({ owned: [played("monthly")], rows });
    const billing = launch();
    expect((await billing.status()).periodEndsAt).toBeNull();
    await billing.identify(ME, account);
    await vi.waitFor(async () => expect(await billing.status()).toEqual({ active: true, plan: "monthly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date("2027-01-16T00:00:00Z") }));
  });

  it("#632 AC-9 기기가 체험으로 알아도, 서버가 확인한 만료와 체험 여부를 쓴다", async () => {
    const guess = played("yearly", { isTrial: true, expiresAt: "2026-12-24T00:00:00Z" });
    const { account, launch } = setup({ owned: [guess], rows: [row({ store: "play", purchasedAt: "2026-12-17T00:00:00Z", expiresAt: "2027-12-17T00:00:00Z", trialUsed: false })] });
    const billing = launch();
    expect((await billing.status()).trialEndsAt).toEqual(new Date("2026-12-24T00:00:00Z"));
    await billing.identify(ME, account);
    await vi.waitFor(async () => expect(await billing.status()).toMatchObject({ source: "store", trialEndsAt: null, periodEndsAt: new Date("2027-12-17T00:00:00Z") }));
    // 거꾸로, 다시 설치해 기기가 체험인 줄 몰라도 서버가 알면 체험이다
    const trial = setup({ owned: [played("yearly")], rows: [row({ store: "play", purchasedAt: "2026-12-17T00:00:00Z", expiresAt: "2026-12-24T00:00:00Z", trialUsed: true })] });
    const reinstalled = trial.launch();
    await reinstalled.identify(OTHER, trial.account);
    await vi.waitFor(async () => expect((await reinstalled.status()).trialEndsAt).toEqual(new Date("2026-12-24T00:00:00Z")));
  });

  it("#632 AC-7 복원은 기기에 없으면 계정 기록까지 보고, 기록을 읽지 못하면 없다고 하지 않는다", async () => {
    const { account, launch } = setup({ rows: [row()] });
    const billing = launch();
    await billing.identify(ME, account);
    await expect(billing.restore()).resolves.toMatchObject({ outcome: "restored", status: { source: "account" } });
    const none = setup();
    const empty = none.launch();
    await empty.identify(OTHER, none.account);
    await expect(empty.restore()).resolves.toMatchObject({ outcome: "none" });
    none.account.read.mockRejectedValue(new Error("offline"));
    await expect(empty.restore()).resolves.toMatchObject({ outcome: "failed" });
  });

  it("#632 AC-8 계정 단골이 끝나는 때에 기록을 다시 읽어, 갱신됐으면 끊기지 않고 아니면 끝났다고 알린다", async () => {
    const { account, launch } = setup({ rows: [row({ expiresAt: "2026-12-20T00:00:00Z" })] });
    const billing = launch();
    await billing.identify(ME, account);
    await vi.waitFor(async () => expect((await billing.status()).active).toBe(true));
    const heard: boolean[] = [];
    billing.subscribe((s) => heard.push(s.active));
    account.read.mockResolvedValue([row({ expiresAt: "2026-12-25T00:00:00Z" })]);
    await vi.advanceTimersByTimeAsync(4 * DAY + 10_000);
    expect(heard).toEqual([true]);
    account.read.mockRejectedValue(new Error("offline"));
    await vi.advanceTimersByTimeAsync(5 * DAY);
    expect(heard).toEqual([true, false]);
  });

  it("확인한 지 6시간이 지나면 상태를 물을 때 기록을 다시 읽는다. 읽지 못했으면 1분 뒤부터 다시 해 본다", async () => {
    const { account, launch } = setup({ rows: [row()] });
    const billing = launch();
    await billing.identify(ME, account);
    await billing.status();
    expect(account.read).toHaveBeenCalledTimes(1);
    account.read.mockRejectedValueOnce(new Error("offline"));
    vi.setSystemTime(Date.now() + 6 * HOUR);
    await billing.status();
    await billing.status();
    expect(account.read).toHaveBeenCalledTimes(2);
    vi.setSystemTime(Date.now() + 60_000);
    await billing.status();
    expect(account.read).toHaveBeenCalledTimes(3);
  });

  it("기간이 지난 계정 기록을 다시 확인하지 못했으면 storeStatus는 모름이고, 확인하면 아님이다(앱 아이콘을 잘못 되돌리지 않는다)", async () => {
    const { account, launch } = setup({ rows: [row({ expiresAt: "2026-12-20T00:00:00Z" })] });
    await launch().identify(ME, account);
    await vi.waitFor(() => expect(localStorage.length).toBe(1));
    vi.setSystemTime(Date.now() + 10 * DAY);
    await expect(launch().storeStatus()).resolves.toBeNull();
    const billing = launch();
    await billing.identify(ME, account);
    await vi.waitFor(async () => expect(await billing.storeStatus()).toMatchObject({ active: false }));
    await expect(launch().storeStatus()).resolves.toMatchObject({ active: false });
  });

  it("구독 관리는 Google Play의 이 앱 구독 화면이다", () => {
    expect(setup().launch().manageUrl).toBe("https://play.google.com/store/account/subscriptions?package=com.fumineko.app");
  });
});
