import { SocialLogin } from "@capgo/capacitor-social-login";
import type { LoginMethod } from "@/platform/supabase/types";
import { LoginCancelled, type NativeCredential, type NativeLogin } from "./nativeLogin";

type Plugin = Pick<typeof SocialLogin, "initialize" | "login" | "logout">;

const isCancel = (error: unknown) => typeof error === "object" && error !== null && (error as { code?: unknown }).code === "USER_CANCELLED";

/**
 * Capgo 소셜 로그인 플러그인으로 시트를 띄운다. 처음 부를 때 한 번 초기화한다.
 * Google iOS 클라이언트 ID는 공개 값이라 빌드 때 넣는다(`NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID`).
 * Apple은 인가 코드를 함께 받고(useProperTokenExchange), 코드를 토큰으로 바꾸는 일은 서버 함수가 한다(redirectUrl 없음)
 */
export function createNativeLogin(plugin: Plugin = SocialLogin, googleIosClientId = process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? ""): NativeLogin {
  let ready: Promise<void> | null = null;
  const init = () => {
    ready ??= plugin
      .initialize({
        apple: { redirectUrl: "", useProperTokenExchange: true },
        ...(googleIosClientId && { google: { iOSClientId: googleIosClientId, mode: "online" as const } }),
      })
      .catch((error: unknown) => {
        ready = null;
        throw error;
      });
    return ready;
  };

  const login = async (method: LoginMethod, nonce: string): Promise<NativeCredential> => {
    if (method === "apple") {
      const { result } = await plugin.login({ provider: "apple", options: { scopes: ["email"], nonce } });
      if (!result.idToken) throw new Error("native login: no id token");
      return result.authorizationCode ? { idToken: result.idToken, authorizationCode: result.authorizationCode } : { idToken: result.idToken };
    }
    const { result } = await plugin.login({ provider: "google", options: { scopes: ["email"], nonce } });
    const idToken = "idToken" in result ? result.idToken : null;
    if (!idToken) throw new Error("native login: no id token");
    return { idToken };
  };

  return {
    async signIn(method, hashedNonce) {
      if (method === "google" && !googleIosClientId) throw new Error("native login: google not configured");
      await init();
      try {
        return await login(method, hashedNonce);
      } catch (error) {
        if (isCancel(error)) throw new LoginCancelled();
        throw error;
      }
    },
    async signOut(method, { forget = false } = {}) {
      try {
        await init();
        await plugin.logout({ provider: method, ...(forget && { clearCachedUserInfo: true }) });
      } catch {
        // 흔적이 없거나 플러그인이 지우지 못해도 Supabase 로그아웃은 이미 됐다
      }
    },
  };
}
