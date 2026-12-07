import { PULL_PAGE_SIZE } from "@fumineko/contracts";
import { createClient, type User } from "@supabase/supabase-js";
import { resetAnalyticsIdentity, identifyAccount, markInternalDevice } from "@/platform/analytics";
import { createNonce, LoginCancelled, type NativeCredential, type NativeLogin } from "@/platform/nativeLogin/nativeLogin";
import { reportError } from "@/platform/reportError";
import { AUTH_STORAGE_KEY, type SupabaseConfig } from "./config";
import { rowsToPage, type PulledRow } from "./rows";
import type { AuthUser, LoginMethod, SupabaseServices } from "./types";

const loginMethod = (user: Pick<User, "app_metadata">): LoginMethod | undefined => {
  const provider = user.app_metadata?.["provider"];
  return provider === "google" || provider === "apple" ? provider : undefined;
};

function toUser(user: User | null | undefined): AuthUser | null {
  if (!user) return null;
  const method = loginMethod(user);
  return { id: user.id, ...(user.email && { email: user.email }), ...(method && { method }) };
}

/**
 * 운영자 계정인가. 값은 대시보드나 SQL로만 단다. 브라우저에 저장된 세션을 고치면 자기 브라우저를 표시할 수 있지만,
 * 그 결과는 자기 브라우저가 분석에서 빠지는 것뿐이다. 운영자 계정으로 로그인한 브라우저는 분석에서 뺀다(로그아웃해도 남는다)
 */
export function isOperatorAccount(user: Pick<User, "app_metadata"> | null | undefined): boolean {
  return user?.app_metadata?.["internal"] === true;
}

/** 세션을 읽을 때마다 분석에 알린다. 운영자 브라우저를 표시하고, 로그인한 계정의 기기들을 한 사람으로 묶는다 */
function noteSession(user: User | null | undefined): void {
  if (isOperatorAccount(user)) markInternalDevice();
  if (user) identifyAccount(user.id);
}

/** 오류 문구와 세부에는 본문이 실릴 수 있어 종류(code)만 남긴다 */
const throwIfError = (op: string, error: { code?: string | undefined } | null) => {
  if (error) throw new Error(`supabase ${op}: ${error.code ?? "error"}`);
};

/**
 * Supabase SDK를 쓰는 유일한 곳. 브라우저에서 PKCE로 로그인하고, 공개 키와 RLS로 자기 행만 다룬다.
 * native가 있으면(앱 빌드) 로그인은 네이티브 시트로 받은 ID 토큰으로 하고 페이지를 떠나지 않는다.
 * 첫 진입 번들에 싣지 않도록 동적 import로만 연다.
 */
export function createSupabaseServices({ url, key }: SupabaseConfig, native?: NativeLogin): SupabaseServices {
  const client = createClient(url, key, {
    auth: { flowType: "pkce", storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  const sessionMethod = async () => {
    const { data } = await client.auth.getSession();
    const user = data.session?.user;
    return user ? loginMethod(user) : undefined;
  };

  return {
    auth: {
      async current() {
        const { data, error } = await client.auth.getSession();
        throwIfError("session", error);
        noteSession(data.session?.user);
        return toUser(data.session?.user);
      },
      onChange(listener) {
        const { data } = client.auth.onAuthStateChange((event, session) => {
          noteSession(session?.user);
          // 로그아웃하면 새 익명 기기 식별자로 바꾼다. 세션이 없는 첫 진입에서는 바꾸지 않는다(다시 와도 같은 사람으로 센다)
          if (event === "SIGNED_OUT") resetAnalyticsIdentity();
          listener(toUser(session?.user));
        });
        return () => data.subscription.unsubscribe();
      },
      async signIn(method, returnTo) {
        if (!native) {
          // 웹은 Google 하나다(ADR 0012)
          const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnTo } });
          throwIfError("sign-in", error);
          return { kind: "redirected" };
        }
        const nonce = await createNonce();
        let credential: NativeCredential;
        try {
          credential = await native.signIn(method, nonce.hashed);
        } catch (error) {
          if (error instanceof LoginCancelled) return { kind: "cancelled" };
          throw error;
        }
        const { data, error } = await client.auth.signInWithIdToken({ provider: method, token: credential.idToken, nonce: nonce.raw });
        throwIfError("sign-in", error);
        const user = toUser(data.user);
        if (!user) throw new Error("supabase sign-in: no user");
        return { kind: "signed_in", user };
      },
      async signOut() {
        const method = await sessionMethod();
        const { error } = await client.auth.signOut({ scope: "local" });
        throwIfError("sign-out", error);
        if (native && method) await native.signOut(method);
      },
      async deleteAccount() {
        const { data } = await client.auth.getSession();
        const signedIn = data.session?.user;
        const { error } = await client.rpc("delete_my_account");
        throwIfError("delete", error);
        // 지운 사용자의 토큰은 만료 전까지 남으므로 이 기기의 세션도 버린다
        await client.auth.signOut({ scope: "local" });
        const method = signedIn && loginMethod(signedIn);
        if (native && method) await native.signOut(method, { forget: true });
        return true;
      },
    },
    legal: {
      async hasConsented() {
        // RLS로 자기 행만 보인다
        const { data, error } = await client.from("legal_consents").select("id").limit(1);
        throwIfError("consent read", error);
        return (data ?? []).length > 0;
      },
      async record({ terms, privacy, ageConfirmed }) {
        const { error } = await client.rpc("record_legal_consent", { terms_version: terms, privacy_version: privacy, age_confirmed: ageConfirmed });
        throwIfError("consent", error);
      },
    },
    sync: {
      async push(records) {
        const { data, error } = await client.rpc("push_records", { records });
        throwIfError("push", error);
        return Number(data ?? 0);
      },
      async pull(cursor) {
        const { data, error } = await client.from("sync_records").select("kind,body,seq").gt("seq", cursor).order("seq").limit(PULL_PAGE_SIZE);
        throwIfError("pull", error);
        const { skipped, ...page } = rowsToPage((data ?? []) as PulledRow[], cursor);
        // 본문은 보내지 않고 수만 알린다
        if (skipped) reportError(new Error(`sync pull: ${skipped} unreadable record(s)`));
        return page;
      },
    },
  };
}
