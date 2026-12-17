import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { LoginCancelled, sha256Hex, type NativeLogin } from "@/platform/nativeLogin/nativeLogin";

const supabase = vi.hoisted(() => ({
  session: null as { user: unknown } | null,
  onChange: null as ((event: string, session: { user: unknown } | null) => void) | null,
  signInWithIdToken: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
  signInWithOAuth: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
  invoke: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
  rpc: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
  signOut: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
  select: null as unknown as Mock<(...args: unknown[]) => Promise<unknown>>,
}));
const reported = vi.hoisted(() => ({ reportError: vi.fn() }));
const analytics = vi.hoisted(() => ({ markInternalDevice: vi.fn(), identifyAccount: vi.fn(), resetAnalyticsIdentity: vi.fn() }));

vi.mock("@/platform/analytics", () => analytics);
vi.mock("@/platform/reportError", () => reported);
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: supabase.session }, error: null }),
      onAuthStateChange: (cb: NonNullable<typeof supabase.onChange>) => {
        supabase.onChange = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signInWithIdToken: (...args: unknown[]) => supabase.signInWithIdToken(...args),
      signInWithOAuth: (...args: unknown[]) => supabase.signInWithOAuth(...args),
      signOut: (...args: unknown[]) => supabase.signOut(...args),
    },
    functions: { invoke: (...args: unknown[]) => supabase.invoke(...args) },
    rpc: (...args: unknown[]) => supabase.rpc(...args),
    from: (table: string) => ({ select: (columns: string) => supabase.select(table, columns) }),
  }),
}));

const { createSupabaseServices, isOperatorAccount } = await import("./client");
const services = () => createSupabaseServices({ url: "https://example.supabase.co", key: "sb_publishable_test" });

beforeEach(() => {
  supabase.signInWithIdToken = vi.fn(async () => ({ data: { user: { id: "u1", email: "a@example.com", app_metadata: { provider: "apple" } } }, error: null }));
  supabase.signInWithOAuth = vi.fn(async () => ({ error: null }));
  supabase.invoke = vi.fn(async () => ({ data: null, error: null }));
  supabase.rpc = vi.fn(async () => ({ data: null, error: null }));
  supabase.signOut = vi.fn(async () => ({ error: null }));
  reported.reportError.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  analytics.markInternalDevice.mockClear();
  analytics.identifyAccount.mockClear();
  analytics.resetAnalyticsIdentity.mockClear();
  supabase.session = null;
});

describe("운영자 계정", () => {
  it("app_metadata.internal이 참일 때만 운영자다", () => {
    expect(isOperatorAccount({ app_metadata: { internal: true } })).toBe(true);
    expect(isOperatorAccount({ app_metadata: { internal: "true" } })).toBe(false);
    expect(isOperatorAccount({ app_metadata: {} })).toBe(false);
    expect(isOperatorAccount(null)).toBe(false);
  });

  it("AC-6 이미 있던 운영자 세션을 읽으면 이 브라우저를 내 기기로 표시한다", async () => {
    supabase.session = { user: { id: "u1", app_metadata: { internal: true } } };
    await services().auth.current();
    expect(analytics.markInternalDevice).toHaveBeenCalledOnce();
  });

  it("AC-6 운영자 계정으로 새로 로그인하면 표시하고, 일반 계정은 표시를 바꾸지 않는다", () => {
    const listener = vi.fn();
    services().auth.onChange(listener);
    supabase.onChange?.("SIGNED_IN", { user: { id: "u2", app_metadata: { provider: "google" } } });
    expect(analytics.markInternalDevice).not.toHaveBeenCalled();
    supabase.onChange?.("SIGNED_IN", { user: { id: "u1", app_metadata: { internal: true } } });
    expect(analytics.markInternalDevice).toHaveBeenCalledOnce();
    expect(listener.mock.calls).toEqual([[{ id: "u2", method: "google" }], [{ id: "u1" }]]);
  });
});

describe("로그인한 계정의 기기 묶기", () => {
  it("이용 분석 AC-2 세션을 읽거나 로그인하면 그 계정으로 잇고, 세션이 없으면 잇지도 바꾸지도 않는다", async () => {
    await services().auth.current();
    expect(analytics.identifyAccount).not.toHaveBeenCalled();
    expect(analytics.resetAnalyticsIdentity).not.toHaveBeenCalled();
    supabase.session = { user: { id: "u1", app_metadata: {} } };
    await services().auth.current();
    services().auth.onChange(vi.fn());
    supabase.onChange?.("SIGNED_IN", { user: { id: "u2", app_metadata: {} } });
    expect(analytics.identifyAccount.mock.calls).toEqual([["u1"], ["u2"]]);
    supabase.onChange?.("INITIAL_SESSION", null);
    expect(analytics.resetAnalyticsIdentity).not.toHaveBeenCalled();
  });

  it("이용 분석 AC-2 로그아웃하면 새 익명 식별자로 바꾼다", () => {
    services().auth.onChange(vi.fn());
    supabase.onChange?.("SIGNED_OUT", null);
    expect(analytics.resetAnalyticsIdentity).toHaveBeenCalledOnce();
  });
});

describe("운영자 계정 로그인과 내 기기 표시", () => {
  it("AC-6 운영자 세션을 읽은 브라우저는 실제로 내 기기가 된다", async () => {
    const { createInternalDevice } = await import("@/platform/analytics/internalDevice");
    const data = new Map<string, string>();
    const device = createInternalDevice({ recall: (k) => data.get(k) ?? null, remember: (k, v) => void data.set(k, v) });
    analytics.markInternalDevice.mockImplementation(() => device.markByAccount());
    supabase.session = { user: { id: "u1", app_metadata: { internal: true } } };
    expect(device.isInternal()).toBe(false);
    await services().auth.current();
    expect(device.isInternal()).toBe(true);
    analytics.markInternalDevice.mockReset();
  });
});

const nativeWith = (signIn: NativeLogin["signIn"]) => ({ signIn: vi.fn(signIn), signOut: vi.fn(async () => {}) });
const appServices = (native: NativeLogin, now = () => 0) => createSupabaseServices({ url: "https://example.supabase.co", key: "sb_publishable_test" }, native, now);

describe("웹 로그인", () => {
  it("#373 AC-2 웹은 Google OAuth로 보내고 떠난다고 알린다", async () => {
    await expect(services().auth.signIn("google", "/ko/app")).resolves.toEqual({ kind: "redirected" });
    expect(supabase.signInWithOAuth).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "/ko/app" } });
    expect(supabase.signInWithIdToken).not.toHaveBeenCalled();
  });
});

describe("앱 네이티브 로그인", () => {
  it("#373 AC-1 시트에는 nonce 해시를, Supabase에는 ID 토큰과 원래 nonce를 넘겨 그 자리에서 로그인한다", async () => {
    const native = nativeWith(async () => ({ idToken: "id-token" }));
    const result = await appServices(native).auth.signIn("apple", "/ko/app");
    expect(result).toEqual({ kind: "signed_in", user: { id: "u1", email: "a@example.com", method: "apple" } });
    const [method, hashed] = native.signIn.mock.calls[0]!;
    const { provider, token, nonce } = supabase.signInWithIdToken.mock.calls[0]![0] as { provider: string; token: string; nonce: string };
    expect(method).toBe("apple");
    expect({ provider, token }).toEqual({ provider: "apple", token: "id-token" });
    expect(hashed).toBe(await sha256Hex(nonce));
    expect(nonce).not.toBe(hashed);
    expect(supabase.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("#373 AC-1 Google도 같은 길로 로그인한다", async () => {
    supabase.signInWithIdToken.mockResolvedValueOnce({ data: { user: { id: "u2", app_metadata: { provider: "google" } } }, error: null });
    const result = await appServices(nativeWith(async () => ({ idToken: "g" }))).auth.signIn("google", "/ko/app");
    expect(result).toEqual({ kind: "signed_in", user: { id: "u2", method: "google" } });
    expect(supabase.signInWithIdToken).toHaveBeenCalledWith(expect.objectContaining({ provider: "google", token: "g" }));
  });

  it("#373 AC-3 시트를 닫으면 Supabase를 부르지 않고 그만뒀다고 알린다", async () => {
    const result = await appServices(nativeWith(async () => Promise.reject(new LoginCancelled()))).auth.signIn("google", "/ko/app");
    expect(result).toEqual({ kind: "cancelled" });
    expect(supabase.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("#373 AC-1 Supabase가 토큰을 받지 않으면 종류만 담아 던진다", async () => {
    supabase.signInWithIdToken.mockResolvedValueOnce({ data: { user: null }, error: { code: "bad_jwt" } });
    await expect(appServices(nativeWith(async () => ({ idToken: "x" }))).auth.signIn("apple", "/")).rejects.toThrow("supabase sign-in: bad_jwt");
  });
});

describe("앱 Apple 계정 탈퇴", () => {
  const apple = { user: { id: "u1", app_metadata: { provider: "apple", providers: ["apple"] } } };

  it("#373 AC-6 Apple 확인 시트의 인가 코드로 토큰을 취소한 뒤 계정을 지운다", async () => {
    supabase.session = apple;
    const native = nativeWith(async () => ({ idToken: "t", authorizationCode: "code-1" }));
    await expect(appServices(native).auth.deleteAccount()).resolves.toBe(true);
    expect(native.signIn).toHaveBeenCalledWith("apple", expect.any(String));
    expect(supabase.invoke).toHaveBeenCalledWith("revoke-apple-token", { body: { authorizationCode: "code-1" } });
    expect(supabase.invoke.mock.invocationCallOrder[0]).toBeLessThan(supabase.rpc.mock.invocationCallOrder[0]!);
    expect(supabase.rpc).toHaveBeenCalledWith("delete_my_account");
  });

  it("#373 AC-6 Apple 확인 시트를 닫으면 지우지 않는다", async () => {
    supabase.session = apple;
    await expect(appServices(nativeWith(async () => Promise.reject(new LoginCancelled()))).auth.deleteAccount()).resolves.toBe(false);
    expect(supabase.invoke).not.toHaveBeenCalled();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it("#373 AC-8 토큰 취소가 실패해도 종류만 알리고 계정은 지운다", async () => {
    supabase.session = apple;
    const failure = Object.assign(new Error("Edge Function returned a non-2xx status code: secret"), { name: "FunctionsHttpError" });
    supabase.invoke.mockResolvedValueOnce({ data: null, error: failure });
    await expect(appServices(nativeWith(async () => ({ idToken: "t", authorizationCode: "code-1" }))).auth.deleteAccount()).resolves.toBe(true);
    expect(reported.reportError).toHaveBeenCalledWith(new Error("apple revoke: FunctionsHttpError"));
    expect(supabase.rpc).toHaveBeenCalledWith("delete_my_account");
  });

  it("#373 AC-6 Google 계정과 웹은 Apple 확인 없이 지운다", async () => {
    supabase.session = { user: { id: "u2", app_metadata: { provider: "google", providers: ["google"] } } };
    const native = nativeWith(async () => ({ idToken: "t" }));
    await appServices(native).auth.deleteAccount();
    supabase.session = apple;
    await services().auth.deleteAccount();
    expect(native.signIn).not.toHaveBeenCalled();
    expect(supabase.invoke).not.toHaveBeenCalled();
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
  });

  it("#625 AC-5 Apple 로그인이 없는 기기(Android)에서는 Apple 신원이 있어도 확인 시트와 토큰 취소 없이 지우고, 기기의 Google 흔적을 지운다", async () => {
    vi.stubGlobal("Capacitor", { getPlatform: () => "android" });
    supabase.session = apple;
    const native = nativeWith(async () => ({ idToken: "t" }));
    await appServices(native).auth.signOut();
    await expect(appServices(native).auth.deleteAccount()).resolves.toBe(true);
    expect(native.signIn).not.toHaveBeenCalled();
    expect(supabase.invoke).not.toHaveBeenCalled();
    expect(supabase.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(reported.reportError).not.toHaveBeenCalled();
    expect(native.signOut.mock.calls).toEqual([["google"], ["google", { forget: true }]]);
  });

  it("#373 AC-8 Apple 확인 시트가 닫기 말고 다른 이유로 실패하면 종류만 알리고 취소 없이 계정을 지운다", async () => {
    supabase.session = apple;
    await expect(appServices(nativeWith(async () => Promise.reject(new Error("init failed")))).auth.deleteAccount()).resolves.toBe(true);
    expect(reported.reportError).toHaveBeenCalledWith(new Error("apple revoke: sheet failed"));
    expect(supabase.invoke).not.toHaveBeenCalled();
    expect(supabase.rpc).toHaveBeenCalledWith("delete_my_account");
  });

  it("#373 AC-6 막 Apple로 가입하고 약관을 거절해 지우면, 가입 때 받은 코드를 써서 확인 시트를 다시 띄우지 않는다", async () => {
    let clock = 0;
    const native = nativeWith(async () => ({ idToken: "t", authorizationCode: "signup-code" }));
    const s = appServices(native, () => clock);
    await s.auth.signIn("apple", "/");
    supabase.session = apple;
    clock = 60_000;
    await s.auth.deleteAccount();
    expect(native.signIn).toHaveBeenCalledOnce();
    expect(supabase.invoke).toHaveBeenCalledWith("revoke-apple-token", { body: { authorizationCode: "signup-code" } });
  });

  it("#373 AC-6 가입 때 코드가 4분을 넘겼거나 이미 썼으면 확인 시트로 새 코드를 받는다", async () => {
    let clock = 0;
    let n = 0;
    const native = nativeWith(async () => ({ idToken: "t", authorizationCode: `code-${++n}` }));
    const s = appServices(native, () => clock);
    await s.auth.signIn("apple", "/");
    supabase.session = apple;
    clock = 4 * 60_000;
    await s.auth.deleteAccount();
    await s.auth.deleteAccount();
    expect(supabase.invoke.mock.calls.map((c) => (c[1] as { body: { authorizationCode: string } }).body.authorizationCode)).toEqual(["code-2", "code-3"]);
  });

  it("#373 로그아웃과 탈퇴 뒤 기기의 네이티브 로그인 흔적을 지운다(탈퇴는 Apple 이름까지)", async () => {
    supabase.session = apple;
    const native = nativeWith(async () => ({ idToken: "t", authorizationCode: "c" }));
    await appServices(native).auth.signOut();
    await appServices(native).auth.deleteAccount();
    expect(native.signOut.mock.calls).toEqual([["apple"], ["apple", { forget: true }]]);
  });
});

describe("단골 구매 기록", () => {
  it("AC-8 서명 거래를 구매 기록 함수로 보내고 거래별 결과를 돌려준다", async () => {
    supabase.invoke = vi.fn(async () => ({ data: { results: ["applied", "stale"] }, error: null }));
    expect(await services().dangol.record({ store: "app_store", transactions: ["jws-1", "jws-2"] })).toEqual(["applied", "stale"]);
    expect(supabase.invoke).toHaveBeenCalledWith("dangol-transactions", { body: { transactions: ["jws-1", "jws-2"] } });
  });

  it("#632 AC-5 Play 구매는 상품과 구매 토큰을 play-purchases로 보낸다", async () => {
    supabase.invoke = vi.fn(async () => ({ data: { results: ["applied"] }, error: null }));
    const purchases = [{ productId: "com.fumineko.app.dangol.yearly", purchaseToken: "token-1" }];
    expect(await services().dangol.record({ store: "play", purchases })).toEqual(["applied"]);
    expect(supabase.invoke).toHaveBeenCalledWith("play-purchases", { body: { purchases } });
  });

  it("#632 AC-7 자기 계정의 구매 기록을 읽고, 읽지 못하면 던진다", async () => {
    const row = { store: "play", product_id: "p", environment: "Production", purchased_at: "2026-12-17T00:00:00Z", expires_at: null, revoked_at: null, trial_used: false };
    supabase.select = vi.fn(async () => ({ data: [row], error: null }));
    expect(await services().dangol.read()).toEqual([{ store: "play", productId: "p", environment: "Production", purchasedAt: "2026-12-17T00:00:00Z", expiresAt: null, revokedAt: null, trialUsed: false }]);
    expect(supabase.select).toHaveBeenCalledWith("dangol_purchases", "store,product_id,environment,purchased_at,expires_at,revoked_at,trial_used");
    supabase.select = vi.fn(async () => ({ data: null, error: { message: "down" } }));
    await expect(services().dangol.read()).rejects.toThrow("dangol read");
  });

  it("AC-8 함수가 실패하거나 답의 모양이 다르면 거래 내용 없이 던진다", async () => {
    supabase.invoke = vi.fn(async () => ({ data: null, error: Object.assign(new Error("jws-secret"), { name: "FunctionsHttpError" }) }));
    await expect(services().dangol.record({ store: "app_store", transactions: ["jws-1"] })).rejects.toThrow("supabase dangol record: FunctionsHttpError");
    supabase.invoke = vi.fn(async () => ({ data: { results: ["applied"] }, error: null }));
    await expect(services().dangol.record({ store: "app_store", transactions: ["jws-1", "jws-2"] })).rejects.toThrow("unexpected response");
    supabase.invoke = vi.fn(async () => ({ data: { results: ["weird"] }, error: null }));
    await expect(services().dangol.record({ store: "app_store", transactions: ["jws-1"] })).rejects.toThrow("unexpected response");
  });
});
