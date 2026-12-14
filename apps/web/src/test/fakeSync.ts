import type { WebRepository } from "@/platform/storage/types";
import type { AuthUser } from "@/platform/supabase/types";
import type { AppStore } from "@/store/appStore";
import { createSyncController } from "@/store/syncController";

type FakeSyncOptions = { loginFailed?: boolean; consented?: boolean; restore?: boolean; signOutFails?: boolean; sessionRead?: Promise<void> };

/** 화면 테스트용 동기화. SDK 대신 가짜 로그인을 쓰고, 상태는 setState로 바꿔 화면을 본다 */
export function fakeSync(store: AppStore, repo: WebRepository, user: AuthUser | null = null, { loginFailed = false, consented = true, restore = false, signOutFails = false, sessionRead }: FakeSyncOptions = {}) {
  const calls = { signIn: [] as { method: string; to: string }[], signOut: 0, deleteAccount: 0, consents: [] as { terms: string; privacy: string; ageConfirmed: boolean }[] };
  const sync = createSyncController({
    store,
    repo,
    now: () => new Date(),
    config: { url: "https://example.supabase.co", key: "sb_publishable_test" },
    // restore면 열 때 세션을 읽어 로그인한 상태로 시작한다(동의 창까지 실제 흐름으로 간다). sessionRead가 있으면 그것이 끝날 때까지 세션을 읽는 중이다
    hint: () => restore,
    loginReturn: () => false,
    // loginFailed면 로그인하러 갔다가 로그인 없이 돌아온 화면이다
    loginAttempt: { mark: () => {}, take: () => (loginFailed ? { inApp: true } : null) },
    lock: (fn) => fn(),
    loadEngine: async () => async () => ({ status: "synced", pulled: 0, pushed: 0 }),
    loadServices: async () => ({
      auth: {
        current: async () => {
          await sessionRead;
          return user;
        },
        onChange: () => () => {},
        signIn: async (method, to) => {
          calls.signIn.push({ method, to });
          return { kind: "redirected" };
        },
        signOut: async () => {
          calls.signOut++;
          if (signOutFails) throw new Error("offline");
        },
        deleteAccount: async () => {
          calls.deleteAccount++;
          return true;
        },
      },
      sync: { push: async () => 0, pull: async (cursor) => ({ records: [], cursor, more: false }) },
      legal: { hasConsented: async () => consented || calls.consents.length > 0, record: async (v) => void calls.consents.push(v) },
      dangol: { record: async (transactions) => transactions.map(() => "applied" as const) },
    }),
  });
  return { sync, calls };
}
