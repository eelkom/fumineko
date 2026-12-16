import { afterEach, describe, expect, it, vi } from "vitest";
import { createNativeLogin } from "./capgo";
import { LoginCancelled, sha256Hex } from "./nativeLogin";

vi.mock("@capgo/capacitor-social-login", () => ({ SocialLogin: {} }));

const plugin = (login: (o: unknown) => Promise<unknown>, logout: () => Promise<void> = async () => {}) =>
  ({ initialize: vi.fn(async () => {}), login: vi.fn(login), logout: vi.fn(logout) }) as never as Parameters<typeof createNativeLogin>[0] & { initialize: ReturnType<typeof vi.fn>; login: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn> };

const IDS = { ios: "ios-client", web: "web-client" };
const onAndroid = () => vi.stubGlobal("Capacitor", { getPlatform: () => "android" });
afterEach(() => vi.unstubAllGlobals());

describe("네이티브 로그인 시트", () => {
  it("#373 AC-1 받은 nonce 해시를 시트에 그대로 주고 ID 토큰을 돌려준다. Apple은 인가 코드도 받는다", async () => {
    const p = plugin(async (o) => ((o as { provider: string }).provider === "apple" ? { result: { idToken: "a", authorizationCode: "c" } } : { result: { idToken: "g" } }));
    const native = createNativeLogin(p, IDS);
    await expect(native.signIn("apple", "h1")).resolves.toEqual({ idToken: "a", authorizationCode: "c" });
    await expect(native.signIn("google", "h2")).resolves.toEqual({ idToken: "g" });
    expect(p.login).toHaveBeenCalledWith({ provider: "apple", options: { scopes: ["email"], nonce: "h1" } });
    expect(p.login).toHaveBeenCalledWith({ provider: "google", options: { scopes: ["email"], nonce: "h2" } });
    expect(p.initialize).toHaveBeenCalledOnce();
    expect(p.initialize).toHaveBeenCalledWith({ apple: { redirectUrl: "", useProperTokenExchange: true }, google: { iOSClientId: "ios-client", mode: "online" } });
  });

  it("#373 AC-3 사람이 시트를 닫으면 LoginCancelled를 던진다", async () => {
    const native = createNativeLogin(plugin(async () => Promise.reject(Object.assign(new Error("canceled"), { code: "USER_CANCELLED" }))), IDS);
    await expect(native.signIn("google", "h")).rejects.toBeInstanceOf(LoginCancelled);
  });

  it("다른 실패와 토큰 없는 응답은 그대로 실패다", async () => {
    await expect(createNativeLogin(plugin(async () => Promise.reject(new Error("network"))), IDS).signIn("apple", "h")).rejects.toThrow("network");
    await expect(createNativeLogin(plugin(async () => ({ result: { idToken: null } })), IDS).signIn("apple", "h")).rejects.toThrow("no id token");
  });

  it("Google iOS 클라이언트 ID가 없으면 시트를 띄우지 않고 실패한다", async () => {
    const p = plugin(async () => ({ result: { idToken: "g" } }));
    await expect(createNativeLogin(p, { ...IDS, ios: "" }).signIn("google", "h")).rejects.toThrow("google not configured");
    expect(p.login).not.toHaveBeenCalled();
  });

  it("#373 로그아웃은 수단의 기기 흔적을 지우고, 탈퇴(forget)면 Apple 이름까지 지우며, 실패해도 던지지 않는다", async () => {
    const p = plugin(async () => ({}));
    const native = createNativeLogin(p, IDS);
    await native.signOut("google");
    await native.signOut("apple", { forget: true });
    expect(p.logout.mock.calls).toEqual([[{ provider: "google" }], [{ provider: "apple", clearCachedUserInfo: true }]]);
    const failing = createNativeLogin(plugin(async () => ({}), async () => Promise.reject(new Error("no session"))), IDS);
    await expect(failing.signOut("apple")).resolves.toBeUndefined();
  });

  it("SHA-256 해시는 16진수 64자다", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("#625 AC-2 Android는 웹 클라이언트 ID로 초기화하고, scopes와 접근 토큰 없이 ID 토큰만 받는다", async () => {
    onAndroid();
    const p = plugin(async () => ({ result: { idToken: "g" } }));
    const native = createNativeLogin(p, IDS);
    await expect(native.signIn("google", "h")).resolves.toEqual({ idToken: "g" });
    expect(p.initialize).toHaveBeenCalledWith({ google: { webClientId: "web-client", mode: "online", skipAuthOnlyAuthorizationAfterSignIn: true } });
    expect(p.login).toHaveBeenCalledWith({ provider: "google", options: { nonce: "h" } });
  });

  it("#625 AC-6 Android에서 웹 클라이언트 ID가 없으면 시트를 띄우지 않고 실패한다", async () => {
    onAndroid();
    const p = plugin(async () => ({ result: { idToken: "g" } }));
    await expect(createNativeLogin(p, { ...IDS, web: "" }).signIn("google", "h")).rejects.toThrow("google not configured");
    expect(p.login).not.toHaveBeenCalled();
  });
});
