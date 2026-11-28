import type { WebRepository } from "@/platform/storage/types";
import type { AuthUser } from "@/platform/supabase/types";
import type { AppStore } from "@/store/appStore";
import { createSyncController } from "@/store/syncController";

/** 화면 테스트용 동기화. SDK 대신 가짜 로그인을 쓰고, 상태는 setState로 바꿔 화면을 본다 */
export function fakeSync(store: AppStore, repo: WebRepository, user: AuthUser | null = null, { loginFailed = false } = {}) {
  const calls = { signInWithGoogle: [] as string[], signOut: 0, deleteAccount: 0 };
  const sync = createSyncController({
    store,
    repo,
    now: () => new Date(),
    config: { url: "https://example.supabase.co", key: "sb_publishable_test" },
    hint: () => false,
    loginReturn: () => false,
    // loginFailed면 로그인하러 갔다가 로그인 없이 돌아온 화면이다
    loginAttempt: { mark: () => {}, take: () => (loginFailed ? { inApp: true } : null) },
    lock: (fn) => fn(),
    loadEngine: async () => async () => ({ status: "synced", pulled: 0, pushed: 0 }),
    loadServices: async () => ({
      auth: {
        current: async () => user,
        onChange: () => () => {},
        signInWithGoogle: async (to) => void calls.signInWithGoogle.push(to),
        signOut: async () => void calls.signOut++,
        deleteAccount: async () => void calls.deleteAccount++,
      },
      sync: { push: async () => 0, pull: async (cursor) => ({ records: [], cursor, more: false }) },
    }),
  });
  return { sync, calls };
}
