import "fake-indexeddb/auto";
import { chooseCharacter, createEntry, createSegment, currentCharacter, PROFILE_ID, type DomainDeps } from "@fumineko/domain";
import { openDB } from "idb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DB_VERSION, openIndexedDbRepository, runUpgrades, UPGRADES } from "./indexedDb";
import type { WebRepository } from "./types";

let n = 0;
const deps: DomainDeps = {
  now: () => new Date(2026, 10, 24, 21, 0),
  uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
};
const open: WebRepository[] = [];
const openRepo = async (name: string) => {
  const repo = await openIndexedDbRepository(name);
  open.push(repo);
  return repo;
};
afterEach(() => open.splice(0).forEach((r) => r.close()));

describe("IndexedDB 저장소", () => {
  it("AC-3 기록과 마디를 한 번에 쓰고, 다시 열어도 남는다", async () => {
    const a = await openRepo("db-reopen");
    const entry = createEntry(deps, { mood: 4, note: "산책" });
    const segment = createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 });
    await a.write({ entries: [entry], segments: [segment] });
    a.close();
    const b = await openRepo("db-reopen");
    expect(await b.entries.getAll()).toEqual([entry]);
    expect(await b.segments.getAll()).toEqual([segment]);
  });

  it("AC-3 묶음 중 하나라도 스키마에 맞지 않으면 아무것도 쓰지 않는다", async () => {
    const repo = await openRepo("db-atomic");
    const entry = createEntry(deps, { mood: 3 });
    const broken = { ...createSegment(deps, { source: "daily_entry", mood: 3 }), patternId: "plaid" } as never;
    await expect(repo.write({ entries: [entry], segments: [broken] })).rejects.toThrow();
    expect(await repo.entries.getAll()).toEqual([]);
  });

  it("AC-4 한 탭이 쓰면 다른 탭이 알림을 받고, 두 탭의 기록이 모두 남는다", async () => {
    const tabA = await openRepo("db-tabs");
    const tabB = await openRepo("db-tabs");
    const heardByB = vi.fn();
    const heardByA = vi.fn();
    tabB.subscribe(heardByB);
    tabA.subscribe(heardByA);
    const fromA = createEntry(deps, { mood: 5 });
    const fromB = createEntry(deps, { mood: 1 });
    await tabA.write({ entries: [fromA] });
    await tabB.write({ entries: [fromB] });
    await vi.waitFor(() => expect(heardByB).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(heardByA).toHaveBeenCalledTimes(1));
    const ids = (await tabA.entries.getAll()).map((e) => e.id).sort();
    expect(ids).toEqual([fromA.id, fromB.id].sort());
  });

  it("읽지 못한 행은 지우지 않고 건너뛴다", async () => {
    const repo = await openRepo("db-bad-row");
    const raw = indexedDB.open("db-bad-row");
    await new Promise<void>((resolve) => {
      raw.onsuccess = () => {
        const tx = raw.result.transaction("entries", "readwrite");
        tx.objectStore("entries").put({ id: "broken", mood: 9 });
        tx.oncomplete = () => resolve();
      };
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await repo.entries.getAll()).toEqual([]);
    expect(spy).toHaveBeenCalledWith("[fumineko]", "entries: 1 unreadable record(s)", "");
    expect(await repo.hasUnreadable()).toBe(true);
    raw.result.close();
  });

  it("exclusive는 겹쳐 부른 작업을 하나씩 실행한다", async () => {
    const repo = await openRepo("db-lock");
    const order: string[] = [];
    const job = (id: string) => async () => {
      order.push(`${id}:start`);
      await new Promise((r) => setTimeout(r, 5));
      order.push(`${id}:end`);
    };
    await Promise.all([repo.exclusive(job("a")), repo.exclusive(job("b"))]);
    expect(order).toEqual(["a:start", "a:end", "b:start", "b:end"]);
  });

  it("이미 있는 DB를 다시 열면 지난 업그레이드 단계를 다시 돌지 않는다", async () => {
    const first = await openRepo("db-upgrade");
    first.close();
    const step = vi.spyOn(UPGRADES, 0 as never);
    await openRepo("db-upgrade");
    expect(step).not.toHaveBeenCalled();
    expect(UPGRADES).toHaveLength(DB_VERSION);
  });

  it("AC-3 버전 1 DB를 올려도 기록이 남고, 고른 캐릭터를 다시 열어도 읽는다", async () => {
    const entry = createEntry(deps, { mood: 4 });
    const v1 = await openDB("db-v1", 1, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 1) });
    await v1.put("entries", entry);
    v1.close();
    const repo = await openRepo("db-v1");
    expect(await repo.entries.getAll()).toEqual([entry]);
    const profile = chooseCharacter(undefined, "pote", deps);
    await repo.write({ profiles: [profile] });
    repo.close();
    expect(await (await openRepo("db-v1")).profiles.getAll()).toEqual([profile]);
  });

  it("AC-5 옛 친구 id로 저장된 프로필은 버전을 올리면 새 id로 옮겨지고, 이름 값과 고친 시각은 그대로다", async () => {
    const legacy = { id: PROFILE_ID, createdAt: "2026-11-25T09:00:00.000Z", updatedAt: "2026-11-25T10:00:00.000Z", character: "hanko", names: { hanko: "콩이", fumi: "후" }, namePromptDone: true };
    // 친구 id를 옮기는 단계(버전 5) 바로 전
    const before = 4;
    const old = await openDB("db-legacy", before, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, before) });
    await old.put("profiles", legacy);
    old.close();
    const repo = await openRepo("db-legacy");
    expect(await repo.profiles.getAll()).toEqual([{ ...legacy, character: "pote", names: { pote: "콩이", fumi: "후" } }]);
    expect(currentCharacter(await repo.profiles.getAll())).toBe("pote");
  });

  it("버전 5에 저장된 기록은 버전 6에서도 그대로 읽히고 간직·1년 뒤 받기 표시가 없다", async () => {
    const entry = { id: "00000000-0000-4000-8000-0000000000e1", createdAt: "2026-11-25T12:00:00.000Z", updatedAt: "2026-11-25T12:00:00.000Z", localDate: "2026-11-25", mood: 1, note: "비" };
    const old = await openDB("db-v5", 5, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 5) });
    await old.put("entries", entry);
    old.close();
    const repo = await openRepo("db-v5");
    expect(await repo.entries.getAll()).toEqual([entry]);
  });

  it("버전 6에 저장된 프로필은 그 뒤 버전에서도 그대로 읽히고 1년 배달 끄기 표시가 없다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-11-25T09:00:00.000Z", updatedAt: "2026-11-25T10:00:00.000Z", character: "fumi", notesOff: true };
    const old = await openDB("db-v6", 6, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 6) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v6");
    expect(await repo.profiles.getAll()).toEqual([profile]);
  });

  it("버전 7에 저장된 프로필은 버전 8에서도 그대로 읽히고 오늘은 쉬기 표시가 없다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-11-26T09:00:00.000Z", updatedAt: "2026-11-26T10:00:00.000Z", character: "soba", yearLettersOff: true };
    const old = await openDB("db-v7", 7, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 7) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v7");
    expect(await repo.profiles.getAll()).toEqual([profile]);
  });

  it("버전 8 DB를 올리면 기록이 그대로이고 동기화 상태는 비어 있다", async () => {
    const entry = createEntry(deps, { mood: 2 });
    const old = await openDB("db-v8", 8, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 8) });
    await old.put("entries", entry);
    old.close();
    const repo = await openRepo("db-v8");
    expect(await repo.entries.getAll()).toEqual([entry]);
    expect(await repo.syncState.get()).toBeUndefined();
  });

  it("AC-6 동기화 상태는 다시 열어도 남고, 모양이 틀린 값은 없는 것으로 읽는다", async () => {
    const a = await openRepo("db-sync");
    const state = { userId: "u1", cursor: "42", known: { "entry:a": "2026-11-27T10:00:00.000Z|" } };
    await a.syncState.put(state);
    a.close();
    const b = await openRepo("db-sync");
    expect(await b.syncState.get()).toEqual(state);
    await b.syncState.put({ userId: "u1", cursor: "-1", known: {} });
    expect(await b.syncState.get()).toBeUndefined();
    await b.syncState.clear();
    expect(await b.syncState.get()).toBeUndefined();
  });

  it("#626 AC-3 동기화 상태가 깨졌어도 주인이 있다는 것과 읽을 수 있으면 누구인지 안다", async () => {
    const repo = await openRepo("db-owner");
    const put = (value: unknown) => repo.syncState.put(value as never);
    expect(await repo.syncState.owner()).toBeUndefined();
    await put({ userId: "u1", cursor: "1", known: {}, profileChoices: "{}" });
    expect(await repo.syncState.get()).toEqual({ userId: "u1", cursor: "1", known: {}, profileChoices: "{}" });
    expect(await repo.syncState.owner()).toEqual({ userId: "u1" });
    await put({ userId: "u1", cursor: "-1", known: {} });
    expect(await repo.syncState.owner()).toEqual({ userId: "u1" });
    await put({ userId: "u1", cursor: "1", known: {}, profileChoices: 3 });
    expect(await repo.syncState.get()).toBeUndefined();
    for (const broken of [{ userId: "" }, { cursor: "1" }, "x", null]) {
      await put(broken);
      expect(await repo.syncState.owner()).toEqual({ userId: null });
    }
    expect(await repo.hasUnreadable()).toBe(false);
  });

  it("AC-7 기기 기록을 모두 지우면 레코드와 동기화 상태가 사라지고 다른 탭이 알림을 받는다", async () => {
    const tabA = await openRepo("db-clear");
    const tabB = await openRepo("db-clear");
    const heard = vi.fn();
    tabB.subscribe(heard);
    const entry = createEntry(deps, { mood: 3 });
    await tabA.write({ entries: [entry], profiles: [chooseCharacter(undefined, "soba", deps)] });
    await tabA.syncState.put({ userId: "u1", cursor: "1", known: {} });
    await tabA.clearAll();
    expect(await tabB.entries.getAll()).toEqual([]);
    expect(await tabB.profiles.getAll()).toEqual([]);
    expect(await tabB.syncState.get()).toBeUndefined();
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2));
  });

  it("버전 9에 저장된 프로필은 버전 10에서도 그대로 읽히고 로그인 권유 표시가 없다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-11-27T09:00:00.000Z", updatedAt: "2026-11-27T10:00:00.000Z", character: "yuzu" };
    const old = await openDB("db-v9", 9, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 9) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v9");
    expect(await repo.profiles.getAll()).toEqual([profile]);
  });

  it("버전 10에 저장된 프로필은 버전 11에서도 그대로 읽히고 옮기기 안내 표시가 없다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-11-27T09:00:00.000Z", updatedAt: "2026-11-27T10:00:00.000Z", character: "fumi", loginPromptOn: "2026-11-27", loginPromptCount: 1 };
    const old = await openDB("db-v10", 10, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 10) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v10");
    expect(await repo.profiles.getAll()).toEqual([profile]);
  });

  it("버전 11에 저장된 프로필은 버전 12에서도 그대로 읽히고, 마당 상태를 쓰면 다시 열어도 남는다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z", character: "fumi" as const, restedOn: "2026-12-01" };
    const old = await openDB("db-v11", 11, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 11) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v11");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const yard = { lastOpenedOn: "2026-12-10", cells: 6, level: 1, faded: 1, sulky: true as const, leaves: 3, unreadLetters: 2, friendsMet: ["soba" as const] };
    const withYard = { ...profile, yard };
    await repo.write({ profiles: [withYard] });
    repo.close();
    expect(await (await openRepo("db-v11")).profiles.getAll()).toEqual([withYard]);
  });

  it("버전 12에 저장된 마당 상태는 버전 13에서도 그대로 읽히고, 오늘 후미네 기록과 말을 건넨 날을 쓰면 다시 열어도 남는다", async () => {
    const yard = { lastOpenedOn: "2026-12-10", cells: 6, level: 1, faded: 1, leaves: 0, unreadLetters: 0 };
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-10T10:00:00.000Z", character: "fumi" as const, yard };
    const old = await openDB("db-v12", 12, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 12) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v12");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const logged = { ...profile, yard: { ...yard, speechOn: "2026-12-10", log: [{ at: "2026-12-10T04:30:00.000Z", kind: "pet" as const }] } };
    await repo.write({ profiles: [logged] });
    repo.close();
    expect(await (await openRepo("db-v12")).profiles.getAll()).toEqual([logged]);
  });

  it("버전 13에 저장된 프로필은 버전 14에서도 그대로 읽히고, 설정과 마당 고친 시각을 쓰면 다시 열어도 남는다", async () => {
    const yard = { lastOpenedOn: "2026-12-10", cells: 6, level: 1, faded: 1, leaves: 0, unreadLetters: 0 };
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-10T10:00:00.000Z", character: "fumi" as const, yard };
    const old = await openDB("db-v13", 13, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 13) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v13");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const stamped = { ...profile, settingsAt: "2026-12-01T09:00:00.000Z", yard: { ...yard, at: "2026-12-10T10:00:00.000Z" } };
    await repo.write({ profiles: [stamped] });
    repo.close();
    expect(await (await openRepo("db-v13")).profiles.getAll()).toEqual([stamped]);
  });

  it("버전 14에 저장된 프로필은 버전 15에서도 그대로 읽히고, 단골 카드가 온 날과 닫은 것을 쓰면 다시 열어도 남는다", async () => {
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-10T10:00:00.000Z", character: "fumi" as const, settingsAt: "2026-12-10T10:00:00.000Z" };
    const old = await openDB("db-v14", 14, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 14) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v14");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const nudged = { ...profile, dangolNudgeOn: "2026-12-13", dangolNudgeClosed: true };
    await repo.write({ profiles: [nudged] });
    repo.close();
    expect(await (await openRepo("db-v14")).profiles.getAll()).toEqual([nudged]);
  });

  it("AC-2 버전 15에 저장된 프로필은 버전 16에서도 그대로 읽히고, 입은 옷을 쓰면 다시 열어도 남는다", async () => {
    const yard = { lastOpenedOn: "2026-12-14", cells: 2, level: 0, faded: 0, leaves: 0, unreadLetters: 0, at: "2026-12-14T00:00:00.000Z" };
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-14T10:00:00.000Z", character: "fumi" as const, yard };
    const old = await openDB("db-v15", 15, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 15) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v15");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const dressed = { ...profile, yard: { ...yard, wear: { head: "hat" as const, neck: "greenScarf" as const } } };
    await repo.write({ profiles: [dressed] });
    repo.close();
    expect(await (await openRepo("db-v15")).profiles.getAll()).toEqual([dressed]);
  });

  it("AC-5 버전 16에 저장된 프로필은 버전 17에서도 그대로 읽히고, 고른 마당 테마를 쓰면 다시 열어도 남는다", async () => {
    const yard = { lastOpenedOn: "2026-12-14", cells: 2, level: 0, faded: 0, leaves: 0, unreadLetters: 0, at: "2026-12-14T00:00:00.000Z", wear: { head: "hat" as const } };
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-14T10:00:00.000Z", character: "fumi" as const, yard };
    const old = await openDB("db-v16", 16, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 16) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v16");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const themed = { ...profile, yard: { ...yard, wear: { head: "hat" as const, yard: "snow" as const } } };
    await repo.write({ profiles: [themed] });
    repo.close();
    expect(await (await openRepo("db-v16")).profiles.getAll()).toEqual([themed]);
  });

  it("AC-7 버전 17에 저장된 프로필은 버전 18에서도 그대로 읽히고, 단골 상자와 계절 선물을 쓰면 다시 열어도 남는다", async () => {
    const yard = { lastOpenedOn: "2026-12-14", cells: 2, level: 0, faded: 0, leaves: 0, unreadLetters: 0, at: "2026-12-14T00:00:00.000Z", wear: { head: "hat" as const, yard: "snow" as const } };
    const profile = { id: PROFILE_ID, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-14T10:00:00.000Z", character: "fumi" as const, yard };
    const old = await openDB("db-v17", 17, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, 17) });
    await old.put("profiles", profile);
    old.close();
    const repo = await openRepo("db-v17");
    expect(await repo.profiles.getAll()).toEqual([profile]);
    const boxed = { ...profile, yard: { ...yard, tried: ["hat", "snow"], gifts: ["winter-2026"], giftSeen: "winter-2026", paid: true } };
    await repo.write({ profiles: [boxed] });
    repo.close();
    expect(await (await openRepo("db-v17")).profiles.getAll()).toEqual([boxed]);
    expect(DB_VERSION).toBe(18);
  });

  it("업그레이드 단계가 실패하면 DB를 옛 버전 그대로 두고 여는 쪽이 실패를 받는다", async () => {
    const before = DB_VERSION - 1;
    (await openDB("db-fail", before, { upgrade: (db, _old, _new, tx) => runUpgrades(db as never, tx as never, 0, before) })).close();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const step = vi.spyOn(UPGRADES, before as never).mockImplementation((async () => {
      throw new Error("boom");
    }) as never);
    await expect(openIndexedDbRepository("db-fail")).rejects.toBeTruthy();
    step.mockRestore();
    error.mockRestore();
    const reopened = await openDB("db-fail");
    expect(reopened.version).toBe(before);
    reopened.close();
  });
});
