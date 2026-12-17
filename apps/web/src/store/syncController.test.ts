import { createEntry, profileChoices, type DomainDeps } from "@fumineko/domain";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolAccount, DangolProofs } from "@/platform/billing/types";
import { createMemoryRepository } from "@/platform/storage/memory";
import type { AuthUser, SignInResult, SupabaseServices } from "@/platform/supabase/types";
import { createAppStore } from "./appStore";
import { createSyncController, sessionLoginAttempt, SYNC_DEBOUNCE_MS, type LoginAttempt } from "./syncController";
import { runSync } from "./syncEngine";

let n = 0;
const deps: DomainDeps = { now: () => new Date("2026-11-27T21:00:00"), uuid: () => `60000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
const PROOFS: DangolProofs = { store: "app_store", transactions: ["jws-1"] };
const config = { url: "https://example.supabase.co", key: "sb_publishable_test" };

function setup({ user = { id: "u1", email: "a@example.com" } as AuthUser | null, consented = true, hint = true, outcome = "synced" as "synced" | "needs_consent" | "other_account", loginAttempt = { mark: vi.fn(), take: () => null } as LoginAttempt, loginReturn = (() => false) as () => boolean, track = vi.fn(), onUser = vi.fn() } = {}) {
  const repo = createMemoryRepository();
  const store = createAppStore(repo, deps);
  const engine = vi.fn<typeof runSync>(async () => (outcome === "synced" ? { status: "synced", pulled: 0, pushed: 0 } : { status: outcome }));
  const listeners: ((u: AuthUser | null) => void)[] = [];
  const services: SupabaseServices = {
    auth: {
      current: vi.fn(async () => user),
      onChange: (l) => {
        listeners.push(l);
        return () => {};
      },
      signIn: vi.fn(async (): Promise<SignInResult> => ({ kind: "redirected" })),
      signOut: vi.fn(async () => {}),
      deleteAccount: vi.fn(async () => true),
    },
    sync: { push: vi.fn(), pull: vi.fn() },
    legal: { hasConsented: vi.fn(async () => consented), record: vi.fn(async () => {}) },
    dangol: { record: vi.fn<SupabaseServices["dangol"]["record"]>(async () => ["applied"]), read: vi.fn(async () => []) },
  };
  const loadServices = vi.fn(async () => services);
  const controller = createSyncController({ store, repo, now: deps.now, config, hint: () => hint, loadServices, loadEngine: async () => engine, lock: (fn) => fn(), loginAttempt, loginReturn, analytics: { track }, lastLoginMethod: memoryLastMethod(), onUser });
  return { repo, store, engine, services, loadServices, controller, listeners, onUser };
}

function memoryLastMethod() {
  let value: "google" | "apple" | null = null;
  return { get: () => value, save: (m: "google" | "apple") => void (value = m) };
}

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => vi.useRealTimers());

describe("동기화 시점", () => {
  it("설정이 없으면 로그인을 숨긴다", () => {
    const repo = createMemoryRepository();
    const controller = createSyncController({ store: createAppStore(repo, deps), repo, now: deps.now, config: null });
    expect(controller.getState().status).toBe("unavailable");
  });

  it("로그인한 흔적이 없으면 SDK를 불러오지 않는다(첫 진입 번들과 손님 화면을 가볍게)", async () => {
    const { loadServices, controller } = setup({ hint: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("guest"));
    expect(loadServices).not.toHaveBeenCalled();
  });

  it("#550 AC-4 로그인하지 않으면 마당을 꾸며도 기기에만 남고 아무것도 보내지 않는다", async () => {
    const { loadServices, engine, services, controller, store, repo } = setup({ hint: false, user: null });
    await vi.waitFor(() => expect(controller.getState().status).toBe("guest"));
    await store.getState().init();
    await store.getState().wear("head", "hat");
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect((await repo.profiles.getAll())[0]?.yard?.wear).toEqual({ head: "hat" });
    expect(loadServices).not.toHaveBeenCalled();
    expect(engine).not.toHaveBeenCalled();
    expect(services.sync.push).not.toHaveBeenCalled();
  });

  it("로그인한 흔적이 있으면 세션을 읽을 때까지 로그인 여부를 모르고, 흔적이 없으면 처음부터 손님으로 안다", async () => {
    const hinted = setup();
    expect(hinted.controller.getState().authKnown).toBe(false);
    await vi.waitFor(() => expect(hinted.controller.getState().authKnown).toBe(true));
    expect(setup({ hint: false }).controller.getState().authKnown).toBe(true);
  });

  it("AC-3 로그인에서 돌아오면 세션을 읽고 바로 동기화한다", async () => {
    const { engine, controller } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(engine).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", consent: false }));
    expect(controller.getState().email).toBe("a@example.com");
  });

  it("AC-4 계정이 비어 있으면 동의를 기다리고, 동의하면 올린다", async () => {
    const { engine, controller } = setup({ outcome: "needs_consent" });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_consent"));
    engine.mockResolvedValueOnce({ status: "synced", pulled: 0, pushed: 3 });
    await controller.getState().consent();
    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ consent: true }));
    expect(controller.getState().status).toBe("synced");
  });

  it("AC-6 기록이 바뀌면 잠시 뒤 한 번 동기화한다", async () => {
    const { engine, controller, store } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await store.getState().init();
    engine.mockClear();
    await store.getState().addEntry({ mood: 4 });
    await store.getState().chooseCharacter("soba");
    expect(engine).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect(engine).toHaveBeenCalledTimes(1);
  });

  it("AC-6 올리기가 실패하면 실패로 두고, 온라인이 되면 다시 보낸다", async () => {
    const { engine, controller } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    engine.mockRejectedValueOnce(new Error("supabase push: network"));
    await vi.waitFor(() => expect(controller.getState().status).toBe("failed"));
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(engine).toHaveBeenCalledTimes(2);
  });

  it("AC-7 계정을 지우고 기기 기록을 남기지 않으면 기기 기록도 사라진다", async () => {
    const { repo, controller, services } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await repo.write({ entries: [createEntry(deps, { mood: 3 })] });
    await controller.getState().deleteAccount({ keepLocal: false });
    expect(services.auth.deleteAccount).toHaveBeenCalled();
    expect(await repo.entries.getAll()).toEqual([]);
    expect(controller.getState().status).toBe("guest");
  });

  it("AC-7 계정을 지우고 기기 기록을 남기면 기록은 그대로이고 어느 계정의 것도 아니다", async () => {
    const { repo, controller } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    const entry = createEntry(deps, { mood: 3 });
    await repo.write({ entries: [entry] });
    await repo.syncState.put({ userId: "u1", cursor: "3", known: {} });
    await controller.getState().deleteAccount({ keepLocal: true });
    expect(await repo.entries.getAll()).toEqual([entry]);
    expect(await repo.syncState.get()).toBeUndefined();
  });

  it("#479 AC-8 로그인한 사람이 바뀔 때마다 단골 구매 기록을 옮기도록 알리고, 같은 사람이면 다시 알리지 않는다", async () => {
    const { controller, listeners, onUser } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    listeners.forEach((l) => l({ id: "u1", email: "a@example.com" } as AuthUser));
    listeners.forEach((l) => l(null));
    listeners.forEach((l) => l({ id: "u2", email: "b@example.com" } as AuthUser));
    expect(onUser.mock.calls.map(([id]) => id)).toEqual(["u1", null, "u2"]);
    expect(onUser.mock.calls[1]).toEqual([null]);
  });

  it("AC-8 로그인하면 그 계정의 단골 구매 기록을 함께 준다", async () => {
    const { controller, onUser, services } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    const purchases = onUser.mock.calls[0]?.[1] as DangolAccount;
    await expect(purchases.record(PROOFS)).resolves.toEqual(["applied"]);
    expect(services.dangol.record).toHaveBeenCalledWith(PROOFS);
    await expect(purchases.read()).resolves.toEqual([]);
  });

  it("AC-8 다른 사람이 된 뒤에는 앞사람 몫으로 받은 기록이 아무것도 보내거나 읽지 않는다", async () => {
    const { controller, onUser, services, listeners } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    const forFirst = onUser.mock.calls[0]?.[1] as DangolAccount;
    listeners.forEach((l) => l({ id: "u2", email: "b@example.com" } as AuthUser));
    await expect(forFirst.record(PROOFS)).resolves.toEqual([]);
    await expect(forFirst.read()).resolves.toBeNull();
    expect(services.dangol.record).not.toHaveBeenCalled();
    expect(services.dangol.read).not.toHaveBeenCalled();
  });

  it("#632 AC-7 로그인한 흔적이 있어 물었는데 로그인하지 않았으면, 기기에 남은 단골 기록을 지우도록 알린다", async () => {
    const { controller, onUser } = setup({ user: null });
    await vi.waitFor(() => expect(controller.getState().authKnown).toBe(true));
    expect(onUser.mock.calls).toEqual([[null]]);
    // 로그인한 흔적이 없으면 SDK를 부르지 않고 바로 알린다
    const guest = setup({ hint: false, onUser: vi.fn() });
    expect(guest.onUser.mock.calls).toEqual([[null]]);
    expect(guest.loadServices).not.toHaveBeenCalled();
  });

  it("#632 AC-7 세션을 읽지 못했으면(인터넷 없음) 로그아웃으로 알리지 않는다", async () => {
    const onUser = vi.fn();
    const loadServices = vi.fn(async () => Promise.reject(new Error("offline")));
    const repo = createMemoryRepository();
    createSyncController({ store: createAppStore(repo, deps), repo, now: deps.now, config, hint: () => true, loadServices, onUser });
    await vi.waitFor(() => expect(loadServices).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(0);
    expect(onUser).not.toHaveBeenCalled();
  });

  it("다른 탭에서 로그아웃하면 손님으로 돌아가고 기록이 바뀌어도 동기화하지 않는다", async () => {
    const { engine, controller, listeners, store } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await store.getState().init();
    listeners.forEach((l) => l(null));
    expect(controller.getState().status).toBe("guest");
    engine.mockClear();
    await store.getState().addEntry({ mood: 2 });
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect(engine).not.toHaveBeenCalled();
  });

  it("AC-7 동기화가 도는 중에 계정을 지우면, 끝난 동기화가 지운 동기화 상태를 되살리지 않는다", async () => {
    const { repo, controller, engine } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    let finish = () => {};
    engine.mockImplementationOnce(async (args) => {
      await new Promise<void>((r) => (finish = r));
      if (args.isCurrent?.() !== false) await args.repo.syncState.put({ userId: "u1", cursor: "9", known: {} });
      return { status: "synced", pulled: 0, pushed: 0 };
    });
    const running = controller.getState().syncNow();
    await vi.waitFor(() => expect(engine).toHaveBeenCalledTimes(2));
    const deleting = controller.getState().deleteAccount({ keepLocal: true });
    finish();
    await Promise.all([running, deleting]);
    expect(await repo.syncState.get()).toBeUndefined();
    expect(controller.getState().status).toBe("guest");
  });

  it("AC-4 동기화가 도는 중에 동의하면 그 동의로 한 번 더 돈다", async () => {
    const { controller, engine } = setup({ outcome: "needs_consent" });
    let finish = () => {};
    engine.mockImplementationOnce(async () => {
      await new Promise<void>((r) => (finish = r));
      return { status: "needs_consent" };
    });
    await vi.waitFor(() => expect(engine).toHaveBeenCalledTimes(1));
    const consenting = controller.getState().consent();
    engine.mockResolvedValueOnce({ status: "synced", pulled: 0, pushed: 2 });
    finish();
    await consenting;
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ consent: true }));
  });

  it("AC-6 기기 기록을 지우고 로그아웃하려는데 마지막 동기화가 실패하면 지우지도 로그아웃하지도 않는다", async () => {
    const { repo, controller, services, engine } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await repo.write({ entries: [createEntry(deps, { mood: 3 })] });
    engine.mockRejectedValueOnce(new Error("supabase push: network"));
    await expect(controller.getState().signOut({ keepLocal: false })).rejects.toThrow("unsynced records");
    expect((await repo.entries.getAll()).length).toBe(1);
    expect(services.auth.signOut).not.toHaveBeenCalled();
  });

  it("오프라인에서 로그아웃해 요청이 실패해도 기기 기록 지우기는 한다", async () => {
    const { repo, controller, services } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await repo.write({ entries: [createEntry(deps, { mood: 3 })] });
    vi.mocked(services.auth.signOut).mockRejectedValueOnce(new Error("supabase sign-out: network"));
    await expect(controller.getState().signOut({ keepLocal: false })).rejects.toThrow();
    expect(await repo.entries.getAll()).toEqual([]);
    expect(controller.getState().status).toBe("guest");
  });

  it("SDK를 다 불러오기 전에 닫으면 로그인 구독을 걸지 않고 동기화하지 않는다", async () => {
    const repo = createMemoryRepository();
    const onChange = vi.fn(() => () => {});
    let resolve: (s: SupabaseServices) => void = () => {};
    const engine = vi.fn();
    const controller = createSyncController({
      store: createAppStore(repo, deps),
      repo,
      now: deps.now,
      config,
      hint: () => true,
      loadServices: () => new Promise((r) => (resolve = r)),
      loadEngine: async () => engine,
      lock: (fn) => fn(),
    });
    controller.getState().dispose();
    resolve({ auth: { current: async () => ({ id: "u1" }), onChange, signIn: vi.fn(), signOut: vi.fn(), deleteAccount: vi.fn() }, sync: { push: vi.fn(), pull: vi.fn() }, legal: { hasConsented: vi.fn(async () => true), record: vi.fn() }, dangol: { record: vi.fn(), read: vi.fn() } });
    await vi.advanceTimersByTimeAsync(10);
    expect(onChange).not.toHaveBeenCalled();
    expect(engine).not.toHaveBeenCalled();
  });

  it("SDK 불러오기가 한 번 실패해도 다음 로그인에서 다시 불러온다", async () => {
    const repo = createMemoryRepository();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const signIn = vi.fn(async (): Promise<SignInResult> => ({ kind: "redirected" }));
    const loadServices = vi
      .fn()
      .mockRejectedValueOnce(new Error("chunk"))
      .mockResolvedValue({ auth: { current: async () => null, onChange: () => () => {}, signIn, signOut: vi.fn(), deleteAccount: vi.fn() }, sync: { push: vi.fn(), pull: vi.fn() }, legal: { hasConsented: vi.fn(async () => true), record: vi.fn() }, dangol: { record: vi.fn(), read: vi.fn() } });
    const controller = createSyncController({ store: createAppStore(repo, deps), repo, now: deps.now, config, hint: () => false, loadServices, lock: (fn) => fn() });
    await expect(controller.getState().signIn("/ko/app", { screen: "me", inApp: false })).rejects.toThrow("chunk");
    await controller.getState().signIn("/ko/app", { screen: "me", inApp: false });
    expect(signIn).toHaveBeenCalledWith("google", "/ko/app");
  });
});

describe("처음 로그인할 때 약관 동의", () => {
  it("AC-5 동의 기록이 없는 계정이면 동기화하지 않고 동의를 기다린다", async () => {
    const { engine, controller } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    expect(engine).not.toHaveBeenCalled();
    expect(controller.getState().signedIn).toBe(true);
  });

  it("AC-5 동의를 기다리는 동안 기록이 바뀌어도 동기화하지 않는다", async () => {
    const { engine, controller, store } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    await store.getState().init();
    await store.getState().addEntry({ mood: 4 });
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect(engine).not.toHaveBeenCalled();
  });

  it("동의 창 유지 AC-1 동의를 기다리기 전에 예약된 동기화는 기다리는 동안 돌지 않는다(창이 새로 만들어져 체크한 것이 사라지지 않게)", async () => {
    const { engine, controller, store, services } = setup({ consented: false });
    let answer!: (consented: boolean) => void;
    vi.mocked(services.legal.hasConsented).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await vi.waitFor(() => expect(services.legal.hasConsented).toHaveBeenCalledTimes(1));
    // 서버에 동의를 묻는 사이 기기 기록을 다 읽어 동기화가 예약된다
    await store.getState().init();
    await store.getState().addEntry({ mood: 4 });
    answer(false);
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    const seen: string[] = [];
    controller.subscribe((s) => seen.push(s.status));
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect(seen).toEqual([]);
    expect(engine).not.toHaveBeenCalled();
  });

  it("동의 창 유지 AC-1 서버에 동의를 묻는 사이 예약이 울려도, 동의를 기다리게 되면 다시 돌지 않는다", async () => {
    const { controller, store, services } = setup({ consented: false });
    let answer!: (consented: boolean) => void;
    vi.mocked(services.legal.hasConsented).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await vi.waitFor(() => expect(services.legal.hasConsented).toHaveBeenCalledTimes(1));
    await store.getState().init();
    await store.getState().addEntry({ mood: 4 });
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    const seen: string[] = [];
    controller.subscribe((s) => seen.push(s.status));
    answer(false);
    await vi.waitFor(() => expect(seen).toContain("needs_terms"));
    await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
    expect(seen).toEqual(["needs_terms"]);
  });

  it("동의 창 유지 AC-1 기기 기록의 주인이 다르거나 올리기 동의를 기다릴 때도 앞서 예약된 동기화가 돌지 않는다", async () => {
    for (const outcome of ["other_account", "needs_consent"] as const) {
      const { controller, store, engine } = setup({ outcome });
      let finish!: () => void;
      engine.mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve({ status: outcome }))));
      await vi.waitFor(() => expect(engine).toHaveBeenCalledTimes(1));
      await store.getState().init();
      await store.getState().addEntry({ mood: 4 });
      finish();
      await vi.waitFor(() => expect(controller.getState().status).toBe(outcome));
      await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
      expect(engine).toHaveBeenCalledTimes(1);
    }
  });

  it("동의 창 유지 AC-2 동의를 기다리는 동안 생긴 기록도 동의하면 함께 동기화한다", async () => {
    const { engine, controller, store } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    await store.getState().init();
    await store.getState().addEntry({ mood: 4 });
    const synced: number[] = [];
    engine.mockImplementationOnce(async ({ repo }) => {
      synced.push(...(await repo.entries.getAll()).map((e) => e.mood));
      return { status: "synced", pulled: 0, pushed: 1 };
    });
    await controller.getState().agreeTerms({ ageConfirmed: true });
    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ consent: true }));
    expect(synced).toEqual([4]);
  });

  it("AC-6 동의하면 지금 판(약관 1.0, 처리방침 1.0)을 남기고, 기기 기록 올리기까지 한 번에 동기화한다", async () => {
    const { engine, controller, services } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    await controller.getState().agreeTerms({ ageConfirmed: true });
    expect(services.legal.record).toHaveBeenCalledWith({ terms: "1.0", privacy: "1.0", ageConfirmed: true });
    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ userId: "u1", consent: true }));
    expect(controller.getState().status).toBe("synced");
  });

  it("AC-6 동의한 뒤에는 다시 묻지 않는다", async () => {
    const { controller, services } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    await controller.getState().agreeTerms({ ageConfirmed: true });
    await controller.getState().syncNow();
    expect(controller.getState().status).toBe("synced");
    expect(services.legal.hasConsented).toHaveBeenCalledTimes(1);
  });

  it("AC-6 동의 기록이 있는 계정은 다른 기기에서도 묻지 않고 동기화한다", async () => {
    const { engine, controller, services } = setup({ consented: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(engine).toHaveBeenCalledWith(expect.objectContaining({ consent: false }));
    expect(services.legal.record).not.toHaveBeenCalled();
  });

  it("AC-6 동의하면 만 14세 이상 확인을 체크한 값 그대로 남긴다", async () => {
    const { controller, services } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    await controller.getState().agreeTerms({ ageConfirmed: true });
    expect(services.legal.record).toHaveBeenCalledWith({ terms: "1.0", privacy: "1.0", ageConfirmed: true });
  });

  it("#626 AC-6 기기 기록의 주인이 다른 계정이어도 약관을 먼저 묻고, 동의하지 않으면 기기 기록과 주인 표시가 그대로다", async () => {
    const { repo, store, controller, services, engine } = setup({ consented: false });
    const entry = createEntry(deps, { mood: 4 });
    await repo.write({ entries: [entry] });
    const theirs = { userId: "someone-else", cursor: "5", known: {} };
    await repo.syncState.put(theirs);
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    expect(controller.getState().deviceOwnedByOther).toBe(true);
    expect(engine).not.toHaveBeenCalled();
    await controller.getState().declineTerms();
    expect(services.auth.deleteAccount).toHaveBeenCalled();
    expect(await repo.syncState.get()).toEqual(theirs);
    expect(store.getState().entries).toEqual([entry]);
    expect(controller.getState().status).toBe("guest");
  });

  it("#626 AC-6 손님 기록만 있는 기기의 첫 로그인은 기기 기록을 올린다고 알리는 창이다", async () => {
    const { controller } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    expect(controller.getState().deviceOwnedByOther).toBe(false);
  });

  it("AC-7 다른 탭에서 이미 동의했으면 동의하지 않아요를 눌러도 계정을 지우지 않고 동기화한다", async () => {
    const { controller, services } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    vi.mocked(services.legal.hasConsented).mockResolvedValue(true);
    await controller.getState().declineTerms();
    expect(services.auth.deleteAccount).not.toHaveBeenCalled();
    expect(controller.getState().status).toBe("synced");
  });

  it("AC-7 동의하지 않으면 계정을 지우고 손님으로 돌아가며 기기 기록은 남는다", async () => {
    const { repo, controller, services } = setup({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    const entry = createEntry(deps, { mood: 3 });
    await repo.write({ entries: [entry] });
    await controller.getState().declineTerms();
    expect(services.auth.deleteAccount).toHaveBeenCalled();
    expect(await repo.entries.getAll()).toEqual([entry]);
    expect(controller.getState().status).toBe("guest");
  });
});

describe("로그인 시작", () => {
  it("AC-3 앱 안 브라우저에서 시작해도 Google로 보내고, 분석에는 앱 안에서 시작한 것을 남긴다", async () => {
    const repo = createMemoryRepository();
    const track = vi.fn();
    const signIn = vi.fn(async (): Promise<SignInResult> => ({ kind: "redirected" }));
    const loadServices = vi.fn(async () => ({ auth: { current: async () => null, onChange: () => () => {}, signIn, signOut: vi.fn(), deleteAccount: vi.fn() }, sync: { push: vi.fn(), pull: vi.fn() }, legal: { hasConsented: vi.fn(async () => true), record: vi.fn() }, dangol: { record: vi.fn(), read: vi.fn() } }));
    const controller = createSyncController({ store: createAppStore(repo, deps), repo, now: deps.now, config, hint: () => false, loadServices, lock: (fn) => fn(), analytics: { track } });
    await controller.getState().signIn("/ko/app", { screen: "prompt", inApp: true });
    expect(signIn).toHaveBeenCalledWith("google", "/ko/app");
    expect(track).toHaveBeenCalledWith("login_started", { from: "prompt", in_app: true });
  });
});

describe("로그인하지 못하고 돌아옴", () => {
  it("AC-5 로그인하러 보낼 때 표지를 남기고, 다음에 ?code= 없이 열리면 로그인하지 못한 것으로 알린다", async () => {
    const mark = vi.fn();
    const sent = setup({ user: null, hint: false, loginAttempt: { mark, take: () => null } });
    await sent.controller.getState().signIn("/ko/app", { screen: "prompt", inApp: true });
    expect(mark).toHaveBeenCalledWith({ inApp: true });
    expect(sent.controller.getState().loginFailed).toBe(false);

    const track = vi.fn();
    const back = setup({ user: null, hint: false, loginAttempt: { mark, take: () => ({ inApp: true }) }, track });
    expect(back.controller.getState().loginFailed).toBe(true);
    expect(track).toHaveBeenCalledWith("login_failed", { in_app: true });
  });

  it("AC-5 Google에서 ?code=를 들고 돌아왔거나 표지가 없으면 실패로 보지 않는다", () => {
    const track = vi.fn();
    const ok = setup({ loginAttempt: { mark: vi.fn(), take: () => ({ inApp: false }) }, loginReturn: () => true, track });
    expect(ok.controller.getState().loginFailed).toBe(false);
    const fresh = setup({ hint: false, track });
    expect(fresh.controller.getState().loginFailed).toBe(false);
    expect(track).not.toHaveBeenCalledWith("login_failed", expect.anything());
  });

  it("AC-5 Google로 떠나지 못하면 표지를 지운다", async () => {
    const marks: boolean[] = [];
    let held: { inApp: boolean } | null = null;
    const loginAttempt: LoginAttempt = {
      mark: ({ inApp }) => {
        held = { inApp };
        marks.push(inApp);
      },
      take: () => {
        const value = held;
        held = null;
        return value;
      },
    };
    const { controller, services } = setup({ user: null, hint: false, loginAttempt });
    vi.mocked(services.auth.signIn).mockRejectedValueOnce(new Error("offline"));
    await expect(controller.getState().signIn("/ko/app", { screen: "me", inApp: false })).rejects.toThrow("offline");
    expect(marks).toEqual([false]);
    expect(held).toBeNull();
  });

  it("탭 저장소 표지는 꺼내면 지워지고 앱 안 브라우저에서 시작했는지를 들고 온다", () => {
    sessionStorage.clear();
    expect(sessionLoginAttempt.take()).toBeNull();
    sessionLoginAttempt.mark({ inApp: true });
    expect(sessionLoginAttempt.take()).toEqual({ inApp: true });
    expect(sessionLoginAttempt.take()).toBeNull();
    sessionLoginAttempt.mark({ inApp: false });
    expect(sessionLoginAttempt.take()).toEqual({ inApp: false });
  });
});

describe("앱 네이티브 로그인", () => {
  const held = () => {
    let value: { inApp: boolean } | null = null;
    const attempt: LoginAttempt = { mark: (v) => void (value = v), take: () => ((v) => ((value = null), v))(value) };
    return { attempt, peek: () => value };
  };

  it("#373 AC-1 시트로 그 자리에서 로그인하면 표지를 지우고, 마지막 수단을 남기고, 로그인한 사람으로 동기화한다", async () => {
    const { attempt, peek } = held();
    const track = vi.fn();
    const { controller, services, engine } = setup({ user: null, hint: false, loginAttempt: attempt, track });
    vi.mocked(services.auth.signIn).mockResolvedValueOnce({ kind: "signed_in", user: { id: "u9", email: "z@example.com", method: "apple" } });
    await controller.getState().signIn("/ko/app", { screen: "me", inApp: false, method: "apple" });
    expect(services.auth.signIn).toHaveBeenCalledWith("apple", "/ko/app");
    expect(peek()).toBeNull();
    expect(controller.getState()).toMatchObject({ signedIn: true, email: "z@example.com", method: "apple", lastMethod: "apple" });
    expect(track).toHaveBeenCalledWith("login_completed", {});
    await vi.waitFor(() => expect(engine).toHaveBeenCalled());
  });

  it("#373 AC-3 시트를 닫으면 오류 없이 손님 그대로이고 표지도 남지 않는다", async () => {
    const { attempt, peek } = held();
    const { controller, services } = setup({ user: null, hint: false, loginAttempt: attempt });
    vi.mocked(services.auth.signIn).mockResolvedValueOnce({ kind: "cancelled" });
    await expect(controller.getState().signIn("/ko/app", { screen: "prompt", inApp: false, method: "google" })).resolves.toBeUndefined();
    expect(peek()).toBeNull();
    expect(controller.getState()).toMatchObject({ signedIn: false, status: "guest", lastMethod: null });
  });

  it("#373 AC-4 마지막으로 쓴 수단은 기기 저장소에서 읽고 로그인할 때 남긴다", async () => {
    const repo = createMemoryRepository();
    const store = { get: vi.fn(() => "google" as const), save: vi.fn() };
    const signIn = vi.fn(async (): Promise<SignInResult> => ({ kind: "signed_in", user: { id: "u1", method: "apple" } }));
    const loadServices = vi.fn(async () => ({ auth: { current: async () => null, onChange: () => () => {}, signIn, signOut: vi.fn(), deleteAccount: vi.fn() }, sync: { push: vi.fn(), pull: vi.fn() }, legal: { hasConsented: vi.fn(async () => true), record: vi.fn() }, dangol: { record: vi.fn(), read: vi.fn() } }));
    const controller = createSyncController({ store: createAppStore(repo, deps), repo, now: deps.now, config, hint: () => false, loadServices, loadEngine: async () => vi.fn(async () => ({ status: "synced" as const, pulled: 0, pushed: 0 })), lock: (fn) => fn(), lastLoginMethod: store });
    expect(controller.getState().lastMethod).toBe("google");
    await controller.getState().signIn("/ko/app", { screen: "me", inApp: false, method: "apple" });
    expect(store.save).toHaveBeenCalledWith("apple");
    expect(controller.getState().lastMethod).toBe("apple");
  });

  it("#373 AC-6 Apple 확인을 닫아 지우지 않았으면 로그인과 기기 기록을 그대로 둔다", async () => {
    const { controller, services, repo } = setup();
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    await repo.syncState.put({ ...(await repo.syncState.get())!, userId: "u1" });
    vi.mocked(services.auth.deleteAccount).mockResolvedValueOnce(false);
    await controller.getState().deleteAccount({ keepLocal: false });
    expect(controller.getState().signedIn).toBe(true);
    expect((await repo.syncState.get())?.userId).toBe("u1");
  });
});

describe("#626 다른 계정으로 로그인", () => {
  /** 실제 엔진으로 돌린다. 기기에는 someone-else가 모두 올린 기록 하나가 있다 */
  async function switched({ unsynced = false, consented = true, pullFails = false } = {}) {
    const s = setup({ user: null, hint: false, consented });
    s.engine.mockImplementation(runSync);
    vi.mocked(s.services.sync.pull).mockResolvedValue({ records: [], cursor: "0", more: false });
    if (pullFails) vi.mocked(s.services.sync.pull).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(s.services.sync.push).mockResolvedValue(0);
    const entry = createEntry(deps, { mood: 4 });
    await s.repo.write({ entries: [entry] });
    await s.repo.syncState.put({ userId: "someone-else", cursor: "5", known: unsynced ? {} : { [`entry:${entry.id}`]: `${entry.updatedAt}|` }, profileChoices: profileChoices(undefined), syncedAt: entry.updatedAt });
    await s.store.getState().init();
    // 앱을 처음 열며 만든 선물 마디도 앞 계정에 올라가 있다
    const state = (await s.repo.syncState.get())!;
    const gifts = Object.fromEntries((await s.repo.segments.getAll()).map((g) => [`segment:${g.id}`, `${g.updatedAt}|`]));
    await s.repo.syncState.put({ ...state, known: { ...state.known, ...gifts } });
    vi.mocked(s.services.auth.signIn).mockResolvedValueOnce({ kind: "signed_in", user: { id: "u2" } });
    await s.controller.getState().signIn("/ko/app", { screen: "me", inApp: false });
    return { ...s, entry };
  }

  it("AC-1, AC-9 잃을 것이 없으면 묻지 않고 비운 뒤 선물 마디가 있는 후미로 시작하고 그것을 새 계정에 올린다", async () => {
    const { controller, store, repo, services } = await switched();
    const seen: string[] = [];
    controller.subscribe((v) => seen.push(v.status));
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(seen).not.toContain("other_account");
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().segments.map((g) => g.source)).toEqual(["gift"]);
    expect(store.getState().profiles[0]?.yard?.lastOpenedOn).toBe("2026-11-27");
    expect(await repo.syncState.get()).toMatchObject({ userId: "u2" });
    const pushed = vi.mocked(services.sync.push).mock.calls.flatMap(([records]) => records.map((r) => r.kind));
    expect(pushed.sort()).toEqual(["profile", "segment"]);
  });

  it("AC-2 올라가지 않은 것이 있으면 묻고, 로그아웃을 고르면 기기 기록이 그대로다", async () => {
    const { controller, store, entry, repo } = await switched({ unsynced: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("other_account"));
    await controller.getState().signOut({ keepLocal: true });
    expect(store.getState().entries).toEqual([entry]);
    expect((await repo.syncState.get())?.userId).toBe("someone-else");
  });

  it("AC-2 지우기를 고르면 새 계정의 기록으로 바꾼다", async () => {
    const { controller, store, repo } = await switched({ unsynced: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("other_account"));
    await controller.getState().replaceWithAccount();
    expect(controller.getState().status).toBe("synced");
    expect(store.getState().entries).toEqual([]);
    expect((await repo.syncState.get())?.userId).toBe("u2");
  });

  it("AC-5 지우기를 골랐는데 받지 못하면 기록이 그대로이고, 창이 실패를 알리며 다시 고를 수 있다", async () => {
    const { controller, store, entry, services } = await switched({ unsynced: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("other_account"));
    const seen: string[] = [];
    controller.subscribe((v) => seen.push(v.status));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(services.sync.pull).mockRejectedValueOnce(new Error("offline"));
    await expect(controller.getState().replaceWithAccount()).rejects.toThrow();
    spy.mockRestore();
    // 창이 사라졌다 다시 뜨지 않는다
    expect(new Set(seen)).toEqual(new Set(["other_account"]));
    expect(store.getState().entries).toEqual([entry]);
    await controller.getState().replaceWithAccount();
    expect(controller.getState().status).toBe("synced");
  });

  it("AC-4 새 계정의 기록을 받지 못했으면 앞 계정의 기록에 새로 쓰지 않도록 창에서 멈춘다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { controller, store, entry } = await switched({ pullFails: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("other_account"));
    spy.mockRestore();
    expect(store.getState().entries).toEqual([entry]);
    await controller.getState().replaceWithAccount();
    expect(controller.getState().status).toBe("synced");
  });

  it("AC-1 받지 못해 멈췄던 창은 다시 온라인이 되면 저절로 이어지고, 사람이 골라야 하는 창은 그대로 둔다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { controller, store } = await switched({ pullFails: true });
    await vi.waitFor(() => expect(controller.getState().status).toBe("other_account"));
    spy.mockRestore();
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(controller.getState().status).toBe("synced"));
    expect(store.getState().entries).toEqual([]);
    controller.getState().dispose();

    const asking = await switched({ unsynced: true });
    await vi.waitFor(() => expect(asking.controller.getState().status).toBe("other_account"));
    const runs = asking.engine.mock.calls.length;
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
    expect(asking.engine.mock.calls.length).toBe(runs);
    expect(asking.store.getState().entries).toEqual([asking.entry]);
  });

  it("AC-6 처음 만든 계정은 동의한 뒤에야 기기를 비운다", async () => {
    const { controller, store, entry } = await switched({ consented: false });
    await vi.waitFor(() => expect(controller.getState().status).toBe("needs_terms"));
    expect(store.getState().entries).toEqual([entry]);
    await controller.getState().agreeTerms({ ageConfirmed: true });
    expect(controller.getState().status).toBe("synced");
    expect(store.getState().entries).toEqual([]);
  });
});
