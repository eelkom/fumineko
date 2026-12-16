import { SocialLogin } from "@capgo/capacitor-social-login";
import type { LoginMethod } from "@/platform/supabase/types";
import { onAndroidApp } from "@/platform/shell";
import { appLoginMethods } from "./appLoginMethods";
import { LoginCancelled, type NativeCredential, type NativeLogin } from "./nativeLogin";

type Plugin = Pick<typeof SocialLogin, "initialize" | "login" | "logout">;

const isCancel = (error: unknown) => typeof error === "object" && error !== null && (error as { code?: unknown }).code === "USER_CANCELLED";

type GoogleClientIds = { ios: string; web: string };
const BUILD_CLIENT_IDS: GoogleClientIds = {
  ios: process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
  web: process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
};

/** 플랫폼마다 다른 Google 설정. 클라이언트 ID가 없으면 빈 값이다 */
function googleSetup({ ios, web }: GoogleClientIds) {
  if (onAndroidApp()) {
    return (
      web && {
        // 로그인에는 ID 토큰만 쓴다. Google API용 접근 토큰을 더 받는 단계(권한 창이 뜰 수 있다)를 건너뛴다
        init: { webClientId: web, mode: "online" as const, skipAuthOnlyAuthorizationAfterSignIn: true },
        // Android 플러그인은 scopes를 넘기면 거절한다. ID 토큰에 이메일이 이미 들어 있다
        options: {},
      }
    );
  }
  return ios && { init: { iOSClientId: ios, mode: "online" as const }, options: { scopes: ["email"] } };
}

/**
 * Capgo 소셜 로그인 플러그인으로 시트를 띄운다. 처음 부를 때 한 번 초기화한다.
 * Google 클라이언트 ID는 공개 값이라 빌드 때 넣는다. iOS는 iOS 클라이언트(`NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID`), Android는 웹 클라이언트(`NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID`)다.
 * Android는 앱의 패키지 이름과 서명 키를 Google에 등록한 Android 클라이언트로 확인하고, 토큰은 웹 클라이언트를 받는 쪽으로 만든다.
 * Apple은 인가 코드를 함께 받고(useProperTokenExchange), 코드를 토큰으로 바꾸는 일은 서버 함수가 한다(redirectUrl 없음)
 */
export function createNativeLogin(plugin: Plugin = SocialLogin, clientIds: GoogleClientIds = BUILD_CLIENT_IDS): NativeLogin {
  const google = googleSetup(clientIds);
  let ready: Promise<void> | null = null;
  const init = () => {
    ready ??= plugin
      .initialize({
        ...(appLoginMethods().includes("apple") && { apple: { redirectUrl: "", useProperTokenExchange: true } }),
        ...(google && { google: google.init }),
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
    const { result } = await plugin.login({ provider: "google", options: { ...(google && google.options), nonce } });
    const idToken = "idToken" in result ? result.idToken : null;
    if (!idToken) throw new Error("native login: no id token");
    return { idToken };
  };

  return {
    async signIn(method, hashedNonce) {
      if (method === "google" && !google) throw new Error("native login: google not configured");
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
