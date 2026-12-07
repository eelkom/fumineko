import type { LoginMethod } from "@/platform/supabase/types";

const KEY = "fumineko:last-login-method";

/** 이 기기에서 마지막으로 로그인에 쓴 수단. 로그인 창에 표시만 하고 서버, 백업, 분석에는 보내지 않는다 */
export type LastLoginMethod = { get(): LoginMethod | null; save(method: LoginMethod): void };

/** localStorage에 둔다. 저장소를 못 쓰면 표시 없이 지나간다 */
export const localLastLoginMethod: LastLoginMethod = {
  get() {
    try {
      const value = localStorage.getItem(KEY);
      return value === "google" || value === "apple" ? value : null;
    } catch {
      return null;
    }
  },
  save(method) {
    try {
      localStorage.setItem(KEY, method);
    } catch {
      // 표시가 없어도 로그인은 된다
    }
  },
};
