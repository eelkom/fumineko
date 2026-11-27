/**
 * Supabase 설정과 로그인 흔적. 이 파일은 SDK를 가져오지 않아 첫 진입 번들에 실어도 된다.
 * SDK(`./client`)는 로그인한 흔적이 있거나 로그인을 누를 때만 동적으로 불러온다.
 */
import { isServerOnlyKey } from "./publicKey";

export type SupabaseConfig = { url: string; key: string };

/** 세션을 두는 localStorage 키. SDK 기본 키는 프로젝트 주소에서 만들어지므로 고정해 흔적을 싸게 본다 */
export const AUTH_STORAGE_KEY = "fumineko-auth";

/** 빌드 때 들어간 공개 설정. 비어 있거나 공개 키 자리에 서버 전용 키가 있으면 로그인을 숨긴다(빌드도 막는다) */
export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key && !isServerOnlyKey(key) ? { url, key } : null;
}

/** Google 로그인에서 막 돌아왔는가(?code=). SDK가 주소에서 지우기 전에 본다 */
export function isLoginReturn(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("code");
  } catch {
    return false;
  }
}

/** 로그인한 흔적이 있는가. 저장된 세션이 있거나, Google 로그인에서 막 돌아왔다(?code=) */
export function hasAuthHint(): boolean {
  try {
    return isLoginReturn() || window.localStorage.getItem(AUTH_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}
