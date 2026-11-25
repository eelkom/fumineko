import "fake-indexeddb/auto";
import { chooseCharacter, createEntry, createSegment, type DomainDeps } from "@nobinobi/domain";
import { openDB } from "idb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DB_VERSION, openIndexedDbRepository, UPGRADES } from "./indexedDb";
import type { WebRepository } from "./types";

let n = 0;
const deps: DomainDeps = {
  now: () => new Date(2026, 10, 24, 21, 0),
  random: () => 0.5,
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
    expect(spy).toHaveBeenCalledWith("[nobinobi]", "entries: 1 unreadable record(s)", "");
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
    const v1 = await openDB("db-v1", 1, { upgrade: (db) => UPGRADES[0]?.(db as never) });
    await v1.put("entries", entry);
    v1.close();
    const repo = await openRepo("db-v1");
    expect(await repo.entries.getAll()).toEqual([entry]);
    const profile = chooseCharacter(undefined, "hanko", deps);
    await repo.write({ profiles: [profile] });
    repo.close();
    expect(await (await openRepo("db-v1")).profiles.getAll()).toEqual([profile]);
  });
});
