import {
  DANGOL_TRANSACTION_RESULTS,
  DANGOL_TRANSACTIONS_FUNCTION,
  type DangolTransactionResult,
  type DangolTransactionsRequest,
  PLAY_PURCHASES_FUNCTION,
  type PlayPurchasesRequest,
  PULL_PAGE_SIZE,
  REVOKE_APPLE_TOKEN_FUNCTION,
  type RevokeAppleTokenRequest,
} from "@fumineko/contracts";
import { createClient, type User } from "@supabase/supabase-js";
import { resetAnalyticsIdentity, identifyAccount, markInternalDevice } from "@/platform/analytics";
import { createNonce, LoginCancelled, type NativeCredential, type NativeLogin } from "@/platform/nativeLogin/nativeLogin";
import type { DangolProofs } from "@/platform/billing/types";
import { reportError } from "@/platform/reportError";
import { appLoginMethods } from "@/platform/nativeLogin/appLoginMethods";
import { AUTH_STORAGE_KEY, type SupabaseConfig } from "./config";
import { rowsToPage, type PulledRow } from "./rows";
import type { AuthUser, LoginMethod, SupabaseServices } from "./types";

const loginMethod = (user: Pick<User, "app_metadata">): LoginMethod | undefined => {
  const provider = user.app_metadata?.["provider"];
  return provider === "google" || provider === "apple" ? provider : undefined;
};

/** Apple로 가입했거나 Apple 신원이 붙은 계정인가. 탈퇴할 때 Apple 토큰을 취소한다 */
const hasAppleIdentity = (user: Pick<User, "app_metadata">): boolean => {
  const providers: unknown = user.app_metadata?.["providers"];
  return loginMethod(user) === "apple" || (Array.isArray(providers) && providers.includes("apple"));
};

/**
 * 기기에 로그인 흔적을 남긴 수단. Apple로 가입한 계정이 같은 이메일로 이어져 Android에서 Google로 들어올 수 있고,
 * 그때 계정의 수단은 Apple이지만 기기에 남는 것은 Google이다
 */
const traceMethod = (method: LoginMethod): LoginMethod => (appLoginMethods().includes(method) ? method : "google");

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

/** Apple 인가 코드는 5분 동안 한 번 쓸 수 있다. 여유를 두고 4분 안에만 다시 쓴다 */
const APPLE_CODE_REUSE_MS = 4 * 60 * 1000;

/** 서버 함수 오류의 종류. 응답 본문은 보내지 않는다 */
const functionErrorKind = (error: unknown) => (error instanceof Error ? error.name : "error");

/** 서버가 돌려준 거래별 결과. 모양이 다르면 던진다 */
function readResults(data: unknown, count: number): DangolTransactionResult[] {
  const results: unknown = (data as { results?: unknown } | null)?.results;
  const known = (value: unknown): value is DangolTransactionResult => (DANGOL_TRANSACTION_RESULTS as readonly unknown[]).includes(value);
  if (!Array.isArray(results) || results.length !== count || !results.every(known)) throw new Error("supabase dangol record: unexpected response");
  return results;
}

/** 구매 증명을 받는 함수와 본문. 스토어마다 함수가 다르다 */
function dangolRequest(proofs: DangolProofs) {
  if (proofs.store === "play") {
    const body: PlayPurchasesRequest = { purchases: proofs.purchases };
    return { name: PLAY_PURCHASES_FUNCTION, body, count: proofs.purchases.length };
  }
  const body: DangolTransactionsRequest = { transactions: proofs.transactions };
  return { name: DANGOL_TRANSACTIONS_FUNCTION, body, count: proofs.transactions.length };
}

/** `dangol_purchases`에서 읽는 열 */
type DangolPurchaseRow = {
  store: "app_store" | "play";
  product_id: string;
  environment: string;
  purchased_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  trial_used: boolean;
};

/**
 * Supabase SDK를 쓰는 유일한 곳. 브라우저에서 PKCE로 로그인하고, 공개 키와 RLS로 자기 행만 다룬다.
 * native가 있으면(앱 빌드) 로그인은 네이티브 시트로 받은 ID 토큰으로 하고 페이지를 떠나지 않는다.
 * 첫 진입 번들에 싣지 않도록 동적 import로만 연다.
 */
export function createSupabaseServices({ url, key }: SupabaseConfig, native?: NativeLogin, now: () => number = Date.now): SupabaseServices {
  const client = createClient(url, key, {
    auth: { flowType: "pkce", storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  /** 막 Apple로 로그인하며 받은 인가 코드. 한 번 쓰면 버린다 */
  let lastAppleCode: { code: string; at: number } | null = null;

  const sessionMethod = async () => {
    const { data } = await client.auth.getSession();
    const user = data.session?.user;
    return user ? loginMethod(user) : undefined;
  };

  /**
   * Apple 토큰을 취소할 인가 코드. 막 로그인하며 받은 코드가 아직 쓸 수 있으면 그것을, 아니면 Apple 확인 시트로 새로 받는다.
   * 사람이 시트를 닫으면 "cancelled"다. 시트가 다른 이유로 실패하면 종류만 알리고 코드 없이(undefined) 탈퇴를 잇는다
   */
  const appleCodeForRevoke = async (sheet: NativeLogin): Promise<string | "cancelled" | undefined> => {
    const recent = lastAppleCode;
    lastAppleCode = null;
    if (recent && now() - recent.at < APPLE_CODE_REUSE_MS) return recent.code;
    try {
      const { authorizationCode } = await sheet.signIn("apple", (await createNonce()).hashed);
      if (!authorizationCode) reportError(new Error("apple revoke: no authorization code"));
      return authorizationCode;
    } catch (error) {
      if (error instanceof LoginCancelled) return "cancelled";
      reportError(new Error("apple revoke: sheet failed"));
      return undefined;
    }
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
        // 처음 만든 Apple 계정이 약관을 거절하면 바로 지우므로, 그때 확인 시트를 다시 띄우지 않게 이 코드를 잠깐 둔다
        lastAppleCode = method === "apple" && credential.authorizationCode ? { code: credential.authorizationCode, at: now() } : null;
        return { kind: "signed_in", user };
      },
      async signOut() {
        const method = await sessionMethod();
        const { error } = await client.auth.signOut({ scope: "local" });
        throwIfError("sign-out", error);
        if (native && method) await native.signOut(traceMethod(method));
      },
      async deleteAccount() {
        const { data } = await client.auth.getSession();
        const signedIn = data.session?.user;
        if (native && appLoginMethods().includes("apple") && signedIn && hasAppleIdentity(signedIn)) {
          const code = await appleCodeForRevoke(native);
          if (code === "cancelled") return false;
          // 취소에 실패해도 탈퇴는 막지 않는다. 운영자가 알 수 있게 종류만 알린다
          if (code) {
            const body: RevokeAppleTokenRequest = { authorizationCode: code };
            const { error } = await client.functions.invoke(REVOKE_APPLE_TOKEN_FUNCTION, { body });
            if (error) reportError(new Error(`apple revoke: ${functionErrorKind(error)}`));
          }
        }
        const { error } = await client.rpc("delete_my_account");
        throwIfError("delete", error);
        // 지운 사용자의 토큰은 만료 전까지 남으므로 이 기기의 세션도 버린다
        await client.auth.signOut({ scope: "local" });
        const method = signedIn && loginMethod(signedIn);
        if (native && method) await native.signOut(traceMethod(method), { forget: true });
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
    dangol: {
      async record(proofs) {
        const request = dangolRequest(proofs);
        const { data, error } = await client.functions.invoke(request.name, { body: request.body });
        if (error) throw new Error(`supabase dangol record: ${functionErrorKind(error)}`);
        return readResults(data, request.count);
      },
      async read() {
        const { data, error } = await client.from("dangol_purchases").select("store,product_id,environment,purchased_at,expires_at,revoked_at,trial_used");
        throwIfError("dangol read", error);
        return ((data ?? []) as DangolPurchaseRow[]).map((row) => ({
          store: row.store,
          productId: row.product_id,
          environment: row.environment,
          purchasedAt: row.purchased_at,
          expiresAt: row.expires_at,
          revokedAt: row.revoked_at,
          trialUsed: row.trial_used,
        }));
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
