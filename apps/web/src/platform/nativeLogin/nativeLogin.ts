/** 네이티브 로그인 시트의 약속. 플러그인을 가져오지 않아 웹 번들에 실려도 가볍다. 구현은 `./capgo` */
import type { LoginMethod } from "@/platform/supabase/types";

/** 네이티브 로그인 시트가 돌려준 것. 인가 코드는 Apple만 준다(탈퇴할 때 Apple 토큰을 취소하는 데 쓴다) */
export type NativeCredential = { idToken: string; authorizationCode?: string };

/** 앱(Capacitor)의 네이티브 로그인 시트. 웹 빌드에는 없다 */
export interface NativeLogin {
  /** 시트를 띄워 ID 토큰을 받는다. nonce는 해시한 값을 받아 그대로 시트에 준다. 사람이 시트를 닫으면 LoginCancelled를 던진다 */
  signIn(method: LoginMethod, hashedNonce: string): Promise<NativeCredential>;
  /** 기기에 남은 수단의 로그인 흔적(Google 이전 로그인, Apple 신원 토큰)을 지운다. forget이면 Apple이 처음 준 이름도 지운다(탈퇴). 실패해도 던지지 않는다 */
  signOut(method: LoginMethod, options?: { forget?: boolean }): Promise<void>;
}

/** 사람이 로그인 시트를 닫았다. 실패가 아니므로 알리지 않는다 */
export class LoginCancelled extends Error {
  constructor() {
    super("login cancelled");
  }
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

/** 시트에 넘길 nonce. 시트(Apple·Google)에는 SHA-256 해시를 주고, Supabase에는 원래 값을 줘 Supabase가 해시해 맞춘다 */
export async function createNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { raw, hashed: await sha256Hex(raw) };
}
