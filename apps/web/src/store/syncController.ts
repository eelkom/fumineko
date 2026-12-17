import type { EventMap, Tracker } from "@fumineko/analytics";
import { LEGAL_VERSIONS } from "@fumineko/legal/versions";
import { createStore } from "zustand/vanilla";
import type { DangolAccount } from "@/platform/billing/types";
import { reportError } from "@/platform/reportError";
import { localLastLoginMethod, type LastLoginMethod } from "@/platform/lastLoginMethod";
import { createMutex } from "@/platform/storage/mutex";
import type { WebRepository } from "@/platform/storage/types";
import { hasAuthHint, isLoginReturn, supabaseConfig, type SupabaseConfig } from "@/platform/supabase/config";
import type { AuthUser, LoginMethod, SupabaseServices } from "@/platform/supabase/types";
import type { AppStore } from "./appStore";
import type { runSync } from "./syncEngine";

/** 로그인을 누른 곳(쪽지 아래 권유, 마이페이지, 단골 시트, 첫 봉투 전 전에 쓰던 기록 불러오기). 분석 이벤트 login_started의 from 목록이 정본이다 */
export type LoginScreen = EventMap["login_started"]["from"];

export type SyncStatus = "unavailable" | "guest" | "needs_terms" | "needs_consent" | "other_account" | "syncing" | "synced" | "failed";

export interface SyncViewState {
  status: SyncStatus;
  /** 로그인했는가(동의를 기다리거나 실패했어도 로그인한 상태다) */
  signedIn: boolean;
  /** 로그인한 계정의 이메일. 화면에는 일부만 보인다 */
  email?: string | undefined;
  /** 로그인한 계정의 수단(Google, Apple) */
  method?: LoginMethod | undefined;
  /** 이 기기에서 마지막으로 로그인에 쓴 수단. 앱 로그인 창에 표시한다 */
  lastMethod: LoginMethod | null;
  /** 약관을 묻는 동안, 이 기기의 기록이 다른 계정의 것인가. 그러면 동의해도 이 계정에 올리지 않는다 */
  deviceOwnedByOther: boolean;
  /** 마지막으로 동기화를 마친 시각 */
  syncedAt?: string | undefined;
  /** Google 로그인으로 보냈는데 로그인 없이 이 화면으로 돌아왔다(막혔거나 그만뒀다). 다음에 열 때는 거짓이다 */
  loginFailed: boolean;
  /** 이 화면을 연 동안 로그인을 마쳤다(웹은 Google에서 막 돌아왔다). 로그인 직후 한 번 오는 안내가 쓴다 */
  loginCompleted: boolean;
  /** 로그인했는지 알았는가. 로그인한 흔적이 있으면 세션을 읽을 때까지 거짓이다(그동안 signedIn은 거짓이어도 손님이라는 뜻이 아니다) */
  authKnown: boolean;
  /**
   * 로그인을 시작한다. 웹은 Google로 보내고 끝나면 returnTo로 돌아온다. 앱은 고른 수단(method, 기본 Google)의 네이티브 시트로 그 자리에서 로그인한다.
   * 시트를 닫으면 아무 일도 없다. inApp은 앱 안 브라우저에서 시작했는지(분석에만 쓴다)
   */
  signIn(returnTo: string, from: { screen: LoginScreen; inApp: boolean; method?: LoginMethod }): Promise<void>;
  /** 약관에 동의(만 14세 이상 확인 포함)하고, 기기 기록 올리기까지 함께 동의한 것으로 동기화한다. 처음 로그인한 계정에 한 번 */
  agreeTerms(choice: { ageConfirmed: boolean }): Promise<void>;
  /** 약관에 동의하지 않는다. 방금 만든 계정을 지우고 기기 기록은 남긴다. 그사이 다른 탭에서 동의했으면 지우지 않고 동기화한다 */
  declineTerms(): Promise<void>;
  /** 올리기에 동의하고 동기화한다 */
  consent(): Promise<void>;
  /** 이 기기의 기록을 지우고 로그인한 계정의 기록으로 채운다(앞 계정에 올라가지 않은 것이 있어 물었을 때). 계정의 기록을 받지 못하면 지우지 않고 던진다 */
  replaceWithAccount(): Promise<void>;
  /** 로그아웃한다. keepLocal이 아니면 기기 기록도 지운다. 그 전에 한 번 맞추고, 아직 올리지 못한 기록이 있으면 지우지 않고 UnsyncedError를 던진다 */
  signOut(options: { keepLocal: boolean }): Promise<void>;
  /** 계정을 지운다. keepLocal이면 기기 기록을 남기고 어느 계정의 것도 아니게 한다. 앱의 Apple 계정이 확인 시트를 닫으면 지우지 않고 그대로 둔다 */
  deleteAccount(options: { keepLocal: boolean }): Promise<void>;
  syncNow(): Promise<void>;
  dispose(): void;
}

/** 계정에 아직 올리지 못한 기록이 있어 기기 기록을 지우지 않았다 */
export class UnsyncedError extends Error {
  constructor() {
    super("unsynced records");
  }
}

/** 사람이 골라야 동기화가 이어지는 상태. 그동안 자동 동기화를 멈춘다 */
const WAITING_FOR_PERSON: readonly SyncStatus[] = ["needs_terms", "needs_consent", "other_account"];
/** 사람이 골라야 동기화가 이어지는가. 계정 창은 이 상태일 때 열린다 */
export const isWaitingForPerson = (status: SyncStatus): boolean => WAITING_FOR_PERSON.includes(status);

/** 올리기에 동의하거나(consent) 다른 계정의 기기 기록을 지우기로(replace) 고른 것이 없다 */
const NOTHING_CHOSEN = { consent: false, replace: false } as const;

/** 기록이 바뀐 뒤 이만큼 조용하면 올린다. 연달아 고칠 때 한 번만 보낸다 */
export const SYNC_DEBOUNCE_MS = 1500;

type Deps = {
  store: AppStore;
  repo: WebRepository;
  now: () => Date;
  config?: SupabaseConfig | null;
  hint?: () => boolean;
  /** SDK와 엔진은 첫 진입 번들 밖에서 불러온다 */
  loadServices?: (config: SupabaseConfig) => Promise<SupabaseServices>;
  loadEngine?: () => Promise<typeof runSync>;
  /** 탭 사이에서도 한 번에 하나만 동기화한다 */
  lock?: <T>(fn: () => Promise<T>) => Promise<T>;
  /** 분석 이벤트. 저장이나 서버 일이 끝난 뒤에만 남긴다 */
  analytics?: Pick<Tracker, "track">;
  /** Google 로그인에서 막 돌아왔는가 */
  loginReturn?: () => boolean;
  /** Google로 보내기 전에 남기고, 다음에 열 때 꺼내는 표지 */
  loginAttempt?: LoginAttempt;
  /** 이 기기에서 마지막으로 쓴 로그인 수단 */
  lastLoginMethod?: LastLoginMethod;
  /** 로그인한 사람이 바뀌었거나, 열 때 로그인하지 않은 것을 확인했다(둘 다 로그아웃이면 null). 로그인했으면 그 계정의 단골 구매 기록을 함께 준다 */
  onUser?: (userId: string | null, purchases?: DangolAccount) => void;
};

/** 로그인하러 보낸 표지. 꺼내면 지워진다 */
export type LoginAttempt = { mark(from: { inApp: boolean }): void; take(): { inApp: boolean } | null };

const LOGIN_ATTEMPT_KEY = "fumineko:login-attempt";

/** 탭 저장소에 두는 표지. 탭을 닫으면 사라지고, 저장소를 못 쓰면 남기지 않는다 */
export const sessionLoginAttempt: LoginAttempt = {
  mark({ inApp }) {
    try {
      sessionStorage.setItem(LOGIN_ATTEMPT_KEY, inApp ? "in_app" : "browser");
    } catch {
      // 표지 없이도 로그인은 된다
    }
  },
  take() {
    try {
      const value = sessionStorage.getItem(LOGIN_ATTEMPT_KEY);
      if (value === null) return null;
      sessionStorage.removeItem(LOGIN_ATTEMPT_KEY);
      return { inApp: value === "in_app" };
    } catch {
      return null;
    }
  },
};

/** 동기화 실패의 종류. 오류 문구나 본문은 보내지 않는다 */
const failReason = (error: unknown): "offline" | "server" | "other" => {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  return error instanceof Error && error.message.startsWith("supabase ") ? "server" : "other";
};

const browserLock = (): (<T>(fn: () => Promise<T>) => Promise<T>) => {
  const inTab = createMutex();
  return (fn) => {
    const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
    return locks ? locks.request("app-data:sync", fn) : inTab(fn);
  };
};

/**
 * 로그인 상태와 동기화 시점을 맡는다. 로그인한 흔적이 없으면 SDK를 불러오지 않는다.
 * 로그인했으면 처음 열 때, 기록이 바뀔 때, 온라인이 될 때, 탭이 다시 보일 때 동기화한다.
 * 실패하면 기록은 기기에 그대로 있고 다음 시점에 다시 보낸다.
 */
export function createSyncController({
  store,
  repo,
  now,
  config = supabaseConfig(),
  hint = hasAuthHint,
  loadServices = (c) => import("@/platform/supabase/load").then((m) => m.loadSupabaseServices(c)),
  loadEngine = () => import("./syncEngine").then((m) => m.runSync),
  lock = browserLock(),
  analytics = { track: () => {} },
  loginReturn = isLoginReturn,
  loginAttempt = sessionLoginAttempt,
  lastLoginMethod = localLastLoginMethod,
  onUser = () => {},
}: Deps) {
  // SDK가 주소의 ?code=를 지우기 전에 본다
  const returningFromLogin = config !== null && loginReturn();
  // 로그인하러 보냈는데 ?code= 없이 다시 열렸으면 로그인하지 못하고 돌아온 것이다
  const attempt = config === null ? null : loginAttempt.take();
  const loginFailed = attempt !== null && !returningFromLogin;
  const hinted = config !== null && hint();
  if (loginFailed) analytics.track("login_failed", { in_app: attempt.inApp });
  let services: Promise<SupabaseServices> | null = null;
  let user: AuthUser | null = null;
  /** 로그아웃·계정 삭제·기기 바꾸기 때마다 올린다. 그 전에 시작한 동기화는 상태를 쓰지 않는다 */
  let generation = 0;
  let running = false;
  let again = false;
  /** 사람이 방금 고른 것. 다음 동기화가 한 번 쓴다 */
  let pending: { consent: boolean; replace: boolean } = NOTHING_CHOSEN;
  /** 이 탭에서 약관 동의 기록을 확인한 계정. 동의는 계정 기준이라 한 번 확인하면 이 탭에서는 다시 묻지 않는다 */
  let termsConfirmedFor: string | null = null;
  /** 묻는 창이 잃을 것이 있어서가 아니라 새 계정의 기록을 받지 못해 떴다. 다시 온라인이 되면 사람이 고르지 않아도 이어 간다 */
  let stoppedByFailure = false;
  let applying = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stops: (() => void)[] = [];

  const becomeGuest = () => view.setState({ status: "guest", signedIn: false, email: undefined, method: undefined, syncedAt: undefined });

  /** 이 계정에 묶은 단골 구매 기록. 부르기 전에 다른 사람이 되었으면 그 사람의 세션으로 보내거나 읽지 않는다 */
  const purchasesOf = (id: string): DangolAccount => ({
    record: (proofs) => ensureServices().then((s) => (user?.id === id ? s.dangol.record(proofs) : [])),
    read: () => ensureServices().then((s) => (user?.id === id ? s.dangol.read() : null)),
  });

  /** 로그인한 사람을 바꾸는 유일한 곳. 다른 사람이 되면 동기화한다 */
  const setUser = (next: AuthUser | null) => {
    const changed = next?.id !== user?.id;
    user = next;
    if (!changed) return;
    // 다른 사람이 되었으면 앞사람으로 돌던 동기화와 받아 둔 선택을 버린다(두 계정이 섞이지 않게)
    generation++;
    pending = NOTHING_CHOSEN;
    if (next) onUser(next.id, purchasesOf(next.id));
    else onUser(null);
    if (next) {
      view.setState({ signedIn: true, email: next.email, method: next.method });
      void runQueued();
    }
    else becomeGuest();
  };

  /** SDK를 처음 부를 때 불러오고 로그인 상태 구독을 건다. 불러오기에 실패하면 다음에 다시 시도한다 */
  const ensureServices = () => {
    if (!config) return Promise.reject(new Error("supabase not configured"));
    services ??= loadServices(config).then(
      (s) => {
        if (!disposed) stops.push(s.auth.onChange(setUser));
        return s;
      },
      (error: unknown) => {
        services = null;
        throw error;
      },
    );
    return services;
  };

  /** 이 기기의 기록이 다른 계정의 것인가(누구 것인지 알 수 없을 때도) */
  const ownedByOther = async (userId: string) => {
    const owner = await repo.syncState.owner();
    return owner !== undefined && owner.userId !== userId;
  };

  const fail = (error: unknown, from = generation, status: "failed" | "other_account" = "failed") => {
    // 로그아웃이나 계정이 바뀐 뒤에 끝난 동기화의 실패는 지금 상태가 아니다
    if (from !== generation) return;
    reportError(error instanceof Error ? error : new Error(String(error)));
    analytics.track("sync_failed", { reason: failReason(error) });
    view.setState({ status });
  };

  /**
   * 약관에 동의하지 않은 계정(처음 만든 계정)은 기록을 맞추기 전에 동의를 받는다. 동의를 기다려야 하면 needs_terms로 두고 거짓을 돌려준다.
   * 기기 기록의 주인이 다른 계정이어도 약관이 먼저다. 동기화가 잃을 것이 없다고 보고 기기를 비우기 전에 동의를 받아야, 동의하지 않았을 때 로그인 전 그대로다
   */
  async function ensureTermsAgreed(signedIn: AuthUser, legal: SupabaseServices["legal"], isCurrent: () => boolean) {
    if (termsConfirmedFor === signedIn.id) return true;
    const agreed = await legal.hasConsented();
    const deviceOwnedByOther = await ownedByOther(signedIn.id);
    if (!isCurrent() || user?.id !== signedIn.id) return false;
    if (!agreed) {
      view.setState({ status: "needs_terms", deviceOwnedByOther });
      return false;
    }
    termsConfirmedFor = signedIn.id;
    return true;
  }

  async function syncOnce({ consent, replace }: typeof pending) {
    if (!user || disposed) return;
    const { sync: remote, legal } = await ensureServices();
    const runSync = await loadEngine();
    const signedIn = user;
    const mine = generation;
    const isCurrent = () => mine === generation && !disposed;
    // 지우기를 고른 창은 끝날 때까지 떠 있어야 실패를 알릴 수 있다
    view.setState({ ...(replace ? {} : { status: "syncing" as const }), email: signedIn.email });
    if (!(await ensureTermsAgreed(signedIn, legal, isCurrent))) return;
    // 동기화가 기기에 쓴 것은 새로 올릴 변화가 아니다
    const whileApplying = async (fn: () => Promise<void>) => {
      applying = true;
      try {
        await fn();
      } finally {
        applying = false;
      }
    };
    const outcome = await lock(async () => {
      // 줄을 서는 동안 로그아웃했거나 다른 사람이 되었으면 돌지 않는다
      if (!isCurrent() || user?.id !== signedIn.id) return null;
      return runSync({
        repo,
        remote,
        userId: signedIn.id,
        now,
        consent,
        replace,
        isCurrent,
        onLocalChanged: () => whileApplying(() => store.getState().reload()),
        onCleared: () => whileApplying(() => store.getState().startOver()),
      });
    });
    if (!outcome || !isCurrent()) return;
    if (outcome.status === "synced") view.setState({ status: "synced", syncedAt: (await repo.syncState.get())?.syncedAt });
    else view.setState({ status: outcome.status });
  }

  /** 바로 동기화한다. 이미 돌고 있으면 끝난 뒤 한 번 더 돌고, 그사이 사람이 고른 것도 그때 쓴다 */
  async function runQueued({ consent = false, replace = false } = {}) {
    pending = { consent: pending.consent || consent, replace: pending.replace || replace };
    if (running) {
      again = true;
      return;
    }
    running = true;
    const from = generation;
    try {
      do {
        again = false;
        stoppedByFailure = false;
        const chosen = pending;
        pending = NOTHING_CHOSEN;
        await syncOnce(chosen);
      // 사람의 답을 기다리게 되었으면 도는 중에 고른 것이 있을 때만 다시 돈다
      } while (again && (pending.consent || pending.replace || canAutoSync()));
    } catch (error) {
      // 앞 계정의 기록이 남은 채 맞추지 못했으면 창에서 멈춘다. 그대로 쓰게 두면 새로 쓴 기록이 앞 계정의 것이 된다
      const stillOther = user !== null && (await ownedByOther(user.id).catch(() => false));
      stoppedByFailure = stillOther;
      fail(error, from, stillOther ? "other_account" : "failed");
    } finally {
      running = false;
    }
  }

  /** 기기 기록과 동기화 상태를 바꾸는 일은 진행 중인 동기화가 끝난 뒤, 같은 잠금 안에서 한다 */
  const exclusiveReset = async (fn: () => Promise<void>) => {
    generation++;
    pending = NOTHING_CHOSEN;
    clearTimeout(timer);
    timer = undefined;
    await lock(fn);
    await store.getState().reload();
  };

  /** 자동 동기화를 해도 되는가. 약관이나 올리기 동의를 기다리거나 기기 기록의 주인이 다르면 사람이 고를 때까지 멈춘다 */
  const canAutoSync = () => {
    const status = view.getState().status;
    return user !== null && !disposed && !isWaitingForPerson(status);
  };

  const view = createStore<SyncViewState>()(() => ({
    status: config ? "guest" : "unavailable",
    signedIn: false,
    deviceOwnedByOther: false,
    loginFailed,
    loginCompleted: false,
    authKnown: !hinted,
    lastMethod: config ? lastLoginMethod.get() : null,
    async signIn(returnTo, { screen, inApp, method = "google" }) {
      analytics.track("login_started", { from: screen, in_app: inApp });
      const s = await ensureServices();
      // Google로 떠나기 직전에 남기고, 떠나지 못했거나 떠나지 않고 끝났으면 지운다(다음에 열 때 막혀 돌아온 것으로 보지 않게)
      loginAttempt.mark({ inApp });
      let result: Awaited<ReturnType<typeof s.auth.signIn>>;
      try {
        result = await s.auth.signIn(method, returnTo);
      } catch (error) {
        loginAttempt.take();
        throw error;
      }
      if (result.kind === "redirected") return;
      loginAttempt.take();
      if (result.kind === "cancelled") return;
      lastLoginMethod.save(method);
      view.setState({ lastMethod: method });
      loginCompleted();
      setUser(result.user);
    },
    async agreeTerms({ ageConfirmed }) {
      const signedIn = user;
      if (!signedIn) return;
      const s = await ensureServices();
      await s.legal.record({ terms: LEGAL_VERSIONS.terms.version, privacy: LEGAL_VERSIONS.privacy.version, ageConfirmed });
      // 기다리는 사이 로그아웃했거나 다른 사람이 되었으면 그 사람의 동의로 치지 않는다
      if (user?.id !== signedIn.id) return;
      termsConfirmedFor = signedIn.id;
      // 동의 창이 기기 기록 올리기도 함께 알렸으므로 올리기 동의로 한 번에 맞춘다
      analytics.track("sync_consented", {});
      await runQueued({ consent: true });
    },
    async declineTerms() {
      const signedIn = user;
      if (!signedIn) return;
      const s = await ensureServices();
      // 두 탭에 창이 떠 있다가 다른 탭에서 동의했으면, 이미 동의하고 올린 계정을 지우지 않는다
      if (await s.legal.hasConsented()) {
        if (user?.id !== signedIn.id) return;
        termsConfirmedFor = signedIn.id;
        await runQueued();
        return;
      }
      await view.getState().deleteAccount({ keepLocal: true });
    },
    async consent() {
      analytics.track("sync_consented", {});
      await runQueued({ consent: true });
    },
    async replaceWithAccount() {
      await runQueued({ consent: true, replace: true });
      if (view.getState().status === "other_account") throw new Error("device not replaced");
    },
    async signOut({ keepLocal }) {
      const s = await ensureServices();
      if (!keepLocal) {
        // 계정에 아직 없는 기록을 지우지 않도록 마지막으로 한 번 맞춘다
        await runQueued();
        if (view.getState().status !== "synced") throw new UnsyncedError();
      }
      setUser(null);
      try {
        await s.auth.signOut();
      } finally {
        // 로그아웃 요청이 실패해도(오프라인) 기기 세션은 이미 지워졌다. 기기 기록 지우기는 꼭 한다
        if (!keepLocal) await exclusiveReset(() => repo.clearAll());
        else generation++;
        becomeGuest();
      }
    },
    async deleteAccount({ keepLocal }) {
      const s = await ensureServices();
      const deleted = user?.id;
      if (!(await s.auth.deleteAccount())) return;
      setUser(null);
      analytics.track("account_deleted", { kept_local: keepLocal });
      // 기기 기록을 남길 때 주인 표시는 지운 계정의 것일 때만 지운다(다른 계정의 기록을 주인 없는 기록으로 만들지 않는다)
      await exclusiveReset(async () => {
        if (!keepLocal) return repo.clearAll();
        if ((await repo.syncState.owner())?.userId === deleted) await repo.syncState.clear();
      });
      becomeGuest();
    },
    syncNow: () => runQueued(),
    dispose() {
      disposed = true;
      clearTimeout(timer);
      stops.splice(0).forEach((stop) => stop());
    },
  }));

  /** 이 화면을 연 동안 로그인을 마쳤다. 분석에 남기고 로그인 직후 안내가 볼 수 있게 한다 */
  function loginCompleted() {
    analytics.track("login_completed", {});
    view.setState({ loginCompleted: true });
  }

  const runSoon = () => {
    if (!canAutoSync()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      // 예약한 뒤 사람의 답을 기다리게 되었으면 돌지 않는다. 돌면 묻던 창이 새로 만들어져 고르던 것이 사라진다
      if (canAutoSync()) void runQueued();
    }, SYNC_DEBOUNCE_MS);
  };
  stops.push(
    store.subscribe((s, prev) => {
      if (applying) return;
      if (s.entries !== prev.entries || s.segments !== prev.segments || s.timers !== prev.timers || s.profiles !== prev.profiles) runSoon();
    }),
  );
  if (typeof window !== "undefined") {
    const onOnline = () => {
      if (canAutoSync() || (stoppedByFailure && user !== null && !disposed)) void runQueued();
    };
    const onVisibility = () => {
      if (!canAutoSync()) return;
      // 탭을 숨길 때는 기다리던 올리기를 바로 보낸다. 다시 보일 때는 다른 기기가 올린 것을 받는다
      if (document.visibilityState === "hidden" && timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      void runQueued();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    stops.push(() => window.removeEventListener("online", onOnline), () => document.removeEventListener("visibilitychange", onVisibility));
  }

  // 로그인한 흔적이 있을 때만 SDK를 불러와 세션을 본다(Google에서 막 돌아온 경우 포함).
  // 구독이 먼저 같은 사람을 알렸으면 setUser가 두 번 돌리지 않는다
  if (hinted) {
    void ensureServices()
      .then((s) => s.auth.current())
      .then((current) => {
        if (disposed) return;
        if (current && returningFromLogin) loginCompleted();
        // 처음부터 손님이면 setUser는 바뀐 것이 없어 알리지 않는다. 기기에 남은 앞 계정의 단골을 지우도록 알린다
        if (current === null && user === null) onUser(null);
        setUser(current);
        view.setState({ authKnown: true });
      })
      .catch(fail);
  } else {
    onUser(null);
  }

  return view;
}

export type SyncController = ReturnType<typeof createSyncController>;
