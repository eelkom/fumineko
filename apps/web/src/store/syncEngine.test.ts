import type { SyncRecord } from "@fumineko/contracts";
import { chooseCharacter, createEntry, createGiftSegments, createSegment, editEntry, emptyYard, markLoginPromptShown, markPaid, openYard, setNotesEnabled, softDelete, updateProfile, wearInYard, type DomainDeps, type Profile, type YardState } from "@fumineko/domain";
import { describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage/memory";
import type { PullPage, SyncRepository } from "@/platform/supabase/types";
import { runSync } from "./syncEngine";

/** push_records와 같은 규칙의 메모리 서버. 사용자마다 행을 따로 두고 커서는 하나의 시퀀스다 */
function fakeServer(pageSize = 500) {
  let seq = 0;
  const users = new Map<string, Map<string, { record: SyncRecord; seq: number }>>();
  const wins = (a: SyncRecord, b: SyncRecord) => {
    const diff = Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
    return diff > 0 || (diff === 0 && a.deletedAt !== undefined && b.deletedAt === undefined);
  };
  const pushes: SyncRecord[][] = [];
  const forUser = (userId: string): SyncRepository => {
    const rows = users.get(userId) ?? new Map();
    users.set(userId, rows);
    return {
      async push(records) {
        pushes.push([...records]);
        let applied = 0;
        for (const record of records) {
          const key = `${record.kind}:${record.id}`;
          const cur = rows.get(key);
          if (!cur || wins(record, cur.record)) {
            rows.set(key, { record, seq: ++seq });
            applied++;
          }
        }
        return applied;
      },
      async pull(cursor): Promise<PullPage> {
        const after = [...rows.values()].filter((r) => r.seq > Number(cursor)).sort((a, b) => a.seq - b.seq).slice(0, pageSize);
        return { records: after.map((r) => r.record), cursor: String(after.at(-1)?.seq ?? cursor), more: after.length === pageSize };
      },
    };
  };
  return { forUser, pushes, rows: (userId: string) => [...(users.get(userId)?.values() ?? [])].map((r) => r.record) };
}

let n = 0;
const clock = { at: new Date("2026-11-27T10:00:00.000Z") };
const deps: DomainDeps = { now: () => clock.at, uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
const tick = (minutes: number) => (clock.at = new Date(clock.at.getTime() + minutes * 60_000));
const sync = (repo: ReturnType<typeof createMemoryRepository>, remote: SyncRepository, extra: { consent?: boolean; userId?: string; replace?: boolean } = {}) =>
  runSync({ repo, remote, userId: extra.userId ?? "u1", now: deps.now, consent: extra.consent ?? false, replace: extra.replace ?? false, onLocalChanged: () => {}, onCleared: () => {} });

describe("동기화 엔진", () => {
  it("AC-4 처음 로그인했고 계정이 비어 있으면 동의 전에는 아무것도 올리지 않는다", async () => {
    const server = fakeServer();
    const repo = createMemoryRepository({ entries: [createEntry(deps, { mood: 4 })], segments: createGiftSegments(deps) });
    expect(await sync(repo, server.forUser("u1"))).toEqual({ status: "needs_consent" });
    expect(server.pushes).toEqual([]);
    expect(await repo.syncState.get()).toBeUndefined();
  });

  it("AC-4 동의하면 기록, 마디, 프로필을 올리고 예시 데이터는 올리지 않는다", async () => {
    const server = fakeServer();
    const real = createEntry(deps, { mood: 4, note: "산책" });
    const sample = { ...createEntry(deps, { mood: 5 }), isSample: true as const };
    const profile = chooseCharacter(undefined, "soba", deps);
    const repo = createMemoryRepository({ entries: [real, sample], segments: createGiftSegments(deps), profiles: [profile] });
    expect(await sync(repo, server.forUser("u1"), { consent: true })).toMatchObject({ status: "synced", pushed: 3 });
    const ids = server.rows("u1").map((r) => r.id);
    expect(ids).toContain(real.id);
    expect(ids).toContain(profile.id);
    expect(ids).not.toContain(sample.id);
    expect(await repo.syncState.get()).toMatchObject({ userId: "u1" });
  });

  it("AC-5 다른 기기에서 같은 계정으로 들어오면 동의를 다시 묻지 않고 기록과 후미를 받아 온다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository({ entries: [createEntry(deps, { mood: 3 })], segments: createGiftSegments(deps), profiles: [chooseCharacter(undefined, "yuzu", deps)] });
    await sync(a, server.forUser("u1"), { consent: true });
    tick(60);
    // 새 기기는 처음 열 때 선물 마디와 기본 프로필을 스스로 만든다(계정 것보다 늦게)
    const b = createMemoryRepository({ segments: createGiftSegments(deps), profiles: [chooseCharacter(undefined, "fumi", deps)] });
    const changed = vi.fn();
    const out = await runSync({ repo: b, remote: server.forUser("u1"), userId: "u1", now: deps.now, onLocalChanged: changed, onCleared: () => {} });
    expect(out.status).toBe("synced");
    expect(changed).toHaveBeenCalled();
    expect((await b.entries.getAll()).length).toBe(1);
    expect((await b.profiles.getAll())[0]?.character).toBe("yuzu");
    expect((await b.segments.getAll()).length).toBe(createGiftSegments(deps).length);
    // 계정의 후미를 기기 기본 프로필로 덮지 않는다
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({ character: "yuzu" });
    // AC-2 계정의 선물 마디도 기기가 늦게 만든 것으로 덮지 않는다
    const giftTimes = (rows: { createdAt: string }[]) => rows.map((r) => r.createdAt).sort();
    const accountGifts = server.rows("u1").filter((r) => r.kind === "segment").map((r) => r.body as { createdAt: string });
    expect(giftTimes(accountGifts)).toEqual(giftTimes(await a.segments.getAll()));
    expect(giftTimes(await b.segments.getAll())).toEqual(giftTimes(await a.segments.getAll()));
  });

  it("한 기기에서 쉬기를 누르고 다른 기기가 받기 전에 마당을 열어도 쉬기와 마당이 양쪽에 남는다", async () => {
    const server = fakeServer();
    const shared = updateProfile(undefined, { yard: { ...emptyYard(), lastOpenedOn: "2026-11-27" } }, deps);
    const a = createMemoryRepository({ profiles: [shared] });
    await sync(a, server.forUser("u1"), { consent: true });
    const b = createMemoryRepository({ profiles: [shared] });
    await sync(b, server.forUser("u1"));
    tick(60);
    // 기기 B에서 오늘은 쉬기를 누르고 올린다
    await b.write({ profiles: [updateProfile((await b.profiles.getAll())[0], { restedOn: "2026-11-27" }, deps)] });
    await sync(b, server.forUser("u1"));
    tick(60);
    // 기기 A는 받기 전에 마당에서 쓰다듬는다(고친 시각이 B보다 늦다)
    const mine = (await a.profiles.getAll())[0];
    await a.write({ profiles: [updateProfile(mine, { yard: { ...mine!.yard!, cells: 1 } }, deps)] });
    await sync(a, server.forUser("u1"));
    await sync(b, server.forUser("u1"));
    for (const repo of [a, b]) expect((await repo.profiles.getAll())[0]).toMatchObject({ restedOn: "2026-11-27", yard: { cells: 1 } });
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({ restedOn: "2026-11-27", yard: { cells: 1 } });
  });

  it("AC-5 두 기기가 같은 기록을 고치면 늦게 고친 쪽이 양쪽에 남는다", async () => {
    const server = fakeServer();
    const entry = createEntry(deps, { mood: 3 });
    const a = createMemoryRepository({ entries: [entry] });
    await sync(a, server.forUser("u1"), { consent: true });
    const b = createMemoryRepository();
    await sync(b, server.forUser("u1"));
    tick(1);
    await b.write({ entries: [editEntry(entry, { mood: 1 }, deps.now())] });
    tick(1);
    const latest = editEntry(entry, { mood: 5, note: "나중" }, deps.now());
    await a.write({ entries: [latest] });
    await sync(b, server.forUser("u1"));
    await sync(a, server.forUser("u1"));
    await sync(b, server.forUser("u1"));
    expect(await a.entries.getAll()).toEqual([latest]);
    expect(await b.entries.getAll()).toEqual([latest]);
  });

  it("AC-6 올리기가 실패하면 동기화 상태가 그대로이고, 다음 번에 다시 보낸다", async () => {
    const server = fakeServer();
    const remote = server.forUser("u1");
    const repo = createMemoryRepository({ entries: [createEntry(deps, { mood: 3 })] });
    await sync(repo, remote, { consent: true });
    const before = await repo.syncState.get();
    tick(1);
    const offline = createEntry(deps, { mood: 2, note: "지하철" });
    await repo.write({ entries: [offline] });
    const down: SyncRepository = { pull: remote.pull, push: () => Promise.reject(new Error("offline")) };
    await expect(sync(repo, down)).rejects.toThrow("offline");
    expect(await repo.syncState.get()).toEqual(before);
    await sync(repo, remote);
    expect(server.rows("u1").map((r) => r.id)).toContain(offline.id);
  });

  it("AC-6 두 번째부터는 고친 레코드만 올리고, 방금 받은 레코드는 다시 올리지 않는다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository({ entries: [createEntry(deps, { mood: 3 })], segments: createGiftSegments(deps) });
    await sync(a, server.forUser("u1"), { consent: true });
    const b = createMemoryRepository();
    expect(await sync(b, server.forUser("u1"))).toMatchObject({ pushed: 0 });
    expect(await sync(a, server.forUser("u1"))).toMatchObject({ pushed: 0, pulled: 0 });
    tick(1);
    await a.write({ entries: [createEntry(deps, { mood: 4 })] });
    expect(await sync(a, server.forUser("u1"))).toMatchObject({ pushed: 1 });
  });

  it("AC-5 받기는 여러 쪽에 걸쳐 끝까지 받는다", async () => {
    const server = fakeServer(2);
    const entries = Array.from({ length: 5 }, () => createEntry(deps, { mood: 3 }));
    await sync(createMemoryRepository({ entries }), server.forUser("u1"), { consent: true });
    const b = createMemoryRepository();
    await sync(b, server.forUser("u1"));
    expect((await b.entries.getAll()).length).toBe(5);
  });

});

describe("동기화 엔진 시계", () => {
  it("AC-6 다른 기기 시계가 빨라 받은 레코드가 더 늦은 시각이어도, 그보다 이른 시각에 쓴 기기 기록을 올린다", async () => {
    const server = fakeServer();
    const b = createMemoryRepository();
    await sync(b, server.forUser("u1"), { consent: true });
    // A의 시계가 5분 빠르다
    const fast = { ...createEntry(deps, { mood: 3 }), updatedAt: new Date(clock.at.getTime() + 5 * 60_000).toISOString() };
    await sync(createMemoryRepository({ entries: [fast] }), server.forUser("u1"), { consent: true });
    expect(server.rows("u1").map((r) => r.id)).toContain(fast.id);
    await sync(b, server.forUser("u1"));
    tick(1);
    const mine = createEntry(deps, { mood: 2, note: "지금" });
    await b.write({ entries: [mine] });
    expect(await sync(b, server.forUser("u1"))).toMatchObject({ pushed: 1 });
    expect(server.rows("u1").map((r) => r.id)).toContain(mine.id);
  });

  it("AC-6 보낼 수 없는 레코드는 한 번만 알리고 다른 레코드는 막지 않는다", async () => {
    const server = fakeServer();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const good = createEntry(deps, { mood: 3 });
    const bad = { ...createEntry(deps, { mood: 3 }), updatedAt: "2026-11-27T10:00:00.000001Z" };
    const repo = createMemoryRepository({ entries: [good] });
    await (repo.entries as unknown as { put(r: unknown[]): Promise<void> }).put([bad]);
    await sync(repo, server.forUser("u1"), { consent: true });
    expect(server.rows("u1").map((r) => r.id)).toEqual([good.id]);
    await sync(repo, server.forUser("u1"));
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("로그아웃하거나 다른 계정이 되면 받은 것을 기기에 쓰지 않고 올리지도 않는다", async () => {
    const server = fakeServer();
    await sync(createMemoryRepository({ entries: [createEntry(deps, { mood: 3 })] }), server.forUser("u1"), { consent: true });
    const repo = createMemoryRepository({ entries: [createEntry(deps, { mood: 1 })] });
    server.pushes.length = 0;
    await runSync({ repo, remote: server.forUser("u1"), userId: "u1", now: deps.now, consent: true, isCurrent: () => false, onLocalChanged: () => {}, onCleared: () => {} });
    expect((await repo.entries.getAll()).length).toBe(1);
    expect(server.pushes).toEqual([]);
    expect(await repo.syncState.get()).toBeUndefined();
  });
});


describe("마당 상태 동기화", () => {
  const yardOf = async (repo: ReturnType<typeof createMemoryRepository>) => (await repo.profiles.getAll())[0]?.yard;
  /** 기기의 마당을 고쳐 쓴다. 고친 시각은 그때 시계다 */
  const dress = async (repo: ReturnType<typeof createMemoryRepository>, change: (yard: YardState) => YardState) => {
    const mine: Profile | undefined = (await repo.profiles.getAll())[0];
    await repo.write({ profiles: [updateProfile(mine, { yard: change(mine?.yard ?? emptyYard()) }, deps)] });
  };
  const dressed = (yard: YardState) => ({ ...wearInYard(wearInYard(wearInYard(yard, "head", "hat"), "neck", "scarf"), "yard", "snow"), nickname: "콩이" });

  it("#550 AC-1 로그인한 기기에서 고른 옷, 마당 테마, 단골 상자, 애칭이 계정에 올라간다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, dressed);
    await dress(a, (y) => wearInYard(y, "head", "beret"));
    await sync(a, server.forUser("u1"), { consent: true });
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({
      yard: { wear: { head: "beret", neck: "scarf", yard: "snow" }, tried: ["hat", "scarf", "snow", "beret"], nickname: "콩이" },
    });
  });

  it("#550 AC-2 다른 기기에서 같은 계정으로 로그인하면 그 상태가 내려와 마당에 그대로 보인다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, dressed);
    await sync(a, server.forUser("u1"), { consent: true });
    tick(60);
    // 새로 깐 기기는 마당을 처음 열어 빈 마당을 먼저 만든다(계정 것보다 늦게)
    const b = createMemoryRepository();
    await dress(b, (y) => ({ ...y, lastOpenedOn: "2026-11-27" }));
    await sync(b, server.forUser("u1"));
    expect(await yardOf(b)).toMatchObject({ wear: { head: "hat", neck: "scarf", yard: "snow" }, tried: ["hat", "scarf", "snow"], nickname: "콩이" });
  });

  it("#550 AC-3 두 기기에서 서로 다르게 고쳤으면 나중에 고친 쪽 옷과 테마를 따르고, 단골 상자는 둘 다 남는다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, dressed);
    await sync(a, server.forUser("u1"), { consent: true });
    const b = createMemoryRepository();
    await sync(b, server.forUser("u1"));
    tick(1);
    await dress(b, (y) => wearInYard(y, "head", "beret"));
    tick(1);
    // 기기 A가 나중에 고친다
    await dress(a, (y) => ({ ...wearInYard(wearInYard(y, "neck", "greenScarf"), "yard", "blossom"), nickname: "보리" }));
    await sync(b, server.forUser("u1"));
    await sync(a, server.forUser("u1"));
    await sync(b, server.forUser("u1"));
    for (const repo of [a, b]) {
      const yard = await yardOf(repo);
      expect(yard).toMatchObject({ wear: { head: "hat", neck: "greenScarf", yard: "blossom" }, nickname: "보리" });
      expect([...(yard?.tried ?? [])].sort()).toEqual(["beret", "blossom", "greenScarf", "hat", "scarf", "snow"]);
    }
  });

  it("#550 AC-3 나중에 고친 기기가 먼저 올려도, 먼저 고친 기기가 늦게 동기화할 때 나중 쪽을 따른다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, dressed);
    await sync(a, server.forUser("u1"), { consent: true });
    const b = createMemoryRepository();
    await sync(b, server.forUser("u1"));
    tick(1);
    await dress(b, (y) => wearInYard(y, "head", "beret"));
    tick(1);
    await dress(a, (y) => ({ ...wearInYard(y, "head", "nightcap"), nickname: "보리" }));
    await sync(a, server.forUser("u1"));
    await sync(b, server.forUser("u1"));
    await sync(a, server.forUser("u1"));
    for (const repo of [a, b]) {
      const yard = await yardOf(repo);
      expect(yard).toMatchObject({ wear: { head: "nightcap" }, nickname: "보리" });
      expect(yard?.tried).toContain("beret");
    }
  });

  it("#550 로그인 전에 새 기기에서 결제하고 꾸몄으면 계정에 붙을 때 그 단골 상자와 결제한 적이 지워지지 않고 계정에도 올라간다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, dressed);
    await sync(a, server.forUser("u1"), { consent: true });
    tick(60);
    const b = createMemoryRepository();
    await dress(b, (y) => markPaid(wearInYard(y, "head", "ribbon")));
    await sync(b, server.forUser("u1"));
    const box = ["hat", "scarf", "snow", "ribbon"];
    expect(await yardOf(b)).toMatchObject({ wear: { head: "hat", neck: "scarf", yard: "snow" }, tried: box, paid: true, nickname: "콩이" });
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({ yard: { tried: box, paid: true } });
  });

  it("#563 로그인 전에 계정보다 마음을 더 키운 기기가 붙으면 그 단계와 만난 친구가 계정에 올라가고 다른 기기로도 내려온다", async () => {
    const server = fakeServer();
    const a = createMemoryRepository();
    await dress(a, (y) => ({ ...y, cells: 5, level: 1, friendsMet: ["pote"] }));
    await sync(a, server.forUser("u1"), { consent: true });
    tick(60);
    const b = createMemoryRepository();
    await dress(b, (y) => ({ ...y, cells: 18, level: 3, friendsMet: ["soba"] }));
    await sync(b, server.forUser("u1"));
    const grown = { cells: 18, level: 3, friendsMet: ["pote", "soba"] };
    expect(await yardOf(b)).toMatchObject(grown);
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({ yard: grown });
    await sync(a, server.forUser("u1"));
    expect(await yardOf(a)).toMatchObject(grown);
  });

  it("#550 올리기가 실패해도 고친 마당은 기기에 남고, 다음 동기화에 올라간다", async () => {
    const server = fakeServer();
    const remote = server.forUser("u1");
    const a = createMemoryRepository();
    await sync(a, remote, { consent: true });
    tick(1);
    await dress(a, dressed);
    const down: SyncRepository = { pull: remote.pull, push: () => Promise.reject(new Error("offline")) };
    await expect(sync(a, down)).rejects.toThrow("offline");
    expect(await yardOf(a)).toMatchObject({ wear: { head: "hat" }, nickname: "콩이" });
    await sync(a, remote);
    expect(server.rows("u1").find((r) => r.kind === "profile")?.body).toMatchObject({ yard: { wear: { head: "hat" }, nickname: "콩이" } });
  });
});

describe("#626 다른 계정으로 로그인", () => {
  /** u1의 기록을 모두 올린 기기와, 기록이 하나 있는 u2 계정 */
  async function switched() {
    const server = fakeServer();
    const entry = createEntry(deps, { mood: 4, note: "u1의 하루" });
    const profile = updateProfile(undefined, { yard: { ...emptyYard(), lastOpenedOn: "2026-11-27" } }, deps);
    const repo = createMemoryRepository({ entries: [entry], segments: [...createGiftSegments(deps), createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 })], profiles: [profile] });
    await sync(repo, server.forUser("u1"), { consent: true });
    const theirs = createEntry(deps, { mood: 2, note: "u2의 하루" });
    await sync(createMemoryRepository({ entries: [theirs], profiles: [chooseCharacter(undefined, "yuzu", deps)] }), server.forUser("u2"), { userId: "u2", consent: true });
    const u1Rows = server.rows("u1");
    server.pushes.length = 0;
    tick(60);
    const login = (extra: { replace?: boolean; consent?: boolean } = {}, remote = server.forUser("u2")) => sync(repo, remote, { userId: "u2", ...extra });
    const snapshot = async () => ({ entries: await repo.entries.getAll(), segments: await repo.segments.getAll(), profiles: await repo.profiles.getAll(), state: await repo.syncState.get() });
    return { server, repo, entry, profile, theirs, u1Rows, login, snapshot };
  }
  type Switched = Awaited<ReturnType<typeof switched>>;
  const asks = async (change: (s: Switched) => Promise<void>) => {
    const s = await switched();
    await change(s);
    const before = await s.snapshot();
    expect(await s.login({ consent: true })).toEqual({ status: "other_account" });
    expect(await s.snapshot()).toEqual(before);
    expect(s.server.pushes).toEqual([]);
    return s;
  };

  it("AC-1 앞 계정의 것이 모두 올라가 있으면 묻지 않고 새 계정의 기록으로 바꾼다", async () => {
    const { server, repo, theirs, u1Rows, login } = await switched();
    expect(await login()).toMatchObject({ status: "synced" });
    expect(await repo.entries.getAll()).toEqual([theirs]);
    expect((await repo.profiles.getAll()).map((p) => p.character)).toEqual(["yuzu"]);
    expect(await repo.syncState.get()).toMatchObject({ userId: "u2" });
    // AC-4 두 계정의 서버 기록은 그대로다
    expect(server.rows("u1")).toEqual(u1Rows);
    expect(server.rows("u2").filter((r) => r.kind === "entry").map((r) => r.id)).toEqual([theirs.id]);
  });

  it("AC-1 새 계정이 비어 있으면 앞 계정의 기록 없이 시작하고 올리기를 다시 묻지 않는다", async () => {
    const { server, repo, login } = await switched();
    expect(await login({}, server.forUser("u3"))).toMatchObject({ status: "synced", pushed: 0 });
    expect(await repo.entries.getAll()).toEqual([]);
    expect(server.rows("u3")).toEqual([]);
  });

  it("AC-2 로그아웃한 뒤 새로 쓴 기록이 있으면 지우지 않고 묻는다", () =>
    asks(({ repo }) => repo.write({ entries: [createEntry(deps, { mood: 1 })] })));
  it("AC-2 고친 기록이 있으면 지우지 않고 묻는다", () => asks(({ repo, entry }) => repo.write({ entries: [editEntry(entry, { mood: 1 }, deps.now())] })));
  it("AC-2 지운 기록이 있으면 지우지 않고 묻는다", () => asks(({ repo, entry }) => repo.write({ entries: [softDelete(entry, deps.now())] })));
  it("AC-2 설정을 바꿨으면 지우지 않고 묻는다", () => asks(({ repo, profile }) => repo.write({ profiles: [setNotesEnabled(profile, false, deps)] })));
  it("AC-2 마당을 꾸몄으면 지우지 않고 묻는다", () =>
    asks(({ repo, profile }) => repo.write({ profiles: [updateProfile(profile, { yard: wearInYard(profile.yard!, "head", "hat") }, deps)] })));

  it("AC-2 물은 뒤 앞 계정으로 다시 로그인하면 남은 기록이 그 계정에 올라간다", async () => {
    const mine = createEntry(deps, { mood: 1, note: "지하철" });
    const { server, repo } = await asks(({ repo }) => repo.write({ entries: [mine] }));
    await sync(repo, server.forUser("u1"));
    expect(server.rows("u1").map((r) => r.id)).toContain(mine.id);
  });

  it("AC-3 주인을 알 수 없거나 다른 계정의 깨진 상태면 묻는다", async () => {
    for (const userId of [null, "u1"]) {
      const s = await asks(async ({ repo }) => {
        repo.syncState.get = async () => undefined;
        repo.syncState.owner = async () => ({ userId });
      });
      expect(await s.repo.entries.getAll()).toEqual([s.entry]);
    }
  });

  it("AC-3 주인을 알 수 없어도 기기 기록이 로그인한 계정에 있으면 그 계정의 기기로 보고 다시 맞춘다", async () => {
    const { server, repo, entry } = await switched();
    const late = createEntry(deps, { mood: 1 });
    await repo.write({ entries: [late] });
    const { get, owner } = repo.syncState;
    repo.syncState.get = async () => undefined;
    repo.syncState.owner = async () => ({ userId: null });
    expect(await sync(repo, server.forUser("u1"))).toMatchObject({ status: "synced" });
    Object.assign(repo.syncState, { get, owner });
    expect((await repo.entries.getAll()).map((e) => e.id).sort()).toEqual([entry.id, late.id].sort());
    expect(server.rows("u1").map((r) => r.id)).toContain(late.id);
  });

  it("AC-3 깨진 상태여도 같은 계정이면 묻지 않고 처음부터 다시 맞춘다", async () => {
    const { server, repo, entry } = await switched();
    const get = repo.syncState.get;
    repo.syncState.get = async () => undefined;
    expect(await sync(repo, server.forUser("u1"))).toMatchObject({ status: "synced" });
    repo.syncState.get = get;
    expect(await repo.entries.getAll()).toEqual([entry]);
  });

  it("AC-3 읽지 못하는 기록이 있으면 묻는다", () => asks(async ({ repo }) => void (repo.hasUnreadable = async () => true)));

  it("AC-3 보낼 수 없어 건너뛴 기록이 있으면 묻는다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await asks(async ({ repo, server }) => {
      await (repo.entries as unknown as { put(r: unknown[]): Promise<void> }).put([{ ...createEntry(deps, { mood: 3 }), updatedAt: "2026-11-27T10:00:00.000001Z" }]);
      await sync(repo, server.forUser("u1"));
    });
    spy.mockRestore();
  });

  it("AC-3 견줄 프로필 값이 없는 예전 상태면 프로필 판이 같을 때만 묻지 않는다", async () => {
    const forget = async (repo: Switched["repo"]) => {
      const old = { ...(await repo.syncState.get())! };
      delete old.profileChoices;
      await repo.syncState.put(old);
    };
    const same = await switched();
    await forget(same.repo);
    expect(await same.login()).toMatchObject({ status: "synced" });
    await asks(async ({ repo, profile }) => {
      await forget(repo);
      await repo.write({ profiles: [markLoginPromptShown(profile, "2026-11-28", deps)] });
    });
  });

  it("AC-7 로그아웃한 뒤 며칠 만에 앱을 열고 안내를 보기만 했으면 묻지 않는다", async () => {
    const { repo, profile, theirs, login } = await switched();
    const opened = updateProfile(profile, { yard: openYard(profile.yard, "2026-12-05") }, deps);
    await repo.write({ profiles: [markLoginPromptShown(opened, "2026-12-05", deps)] });
    expect(await login()).toMatchObject({ status: "synced" });
    expect(await repo.entries.getAll()).toEqual([theirs]);
  });

  it("예시 기록만 남아 있으면 묻지 않는다", async () => {
    const { repo, login } = await switched();
    await repo.write({ entries: [{ ...createEntry(deps, { mood: 5 }), isSample: true }] });
    expect(await login()).toMatchObject({ status: "synced" });
  });

  it("지우기를 골랐으면 올라가지 않은 것이 있어도 바꾸고, 새 계정에 올리지 않는다", async () => {
    const { server, repo, theirs, login } = await switched();
    const lost = createEntry(deps, { mood: 1 });
    await repo.write({ entries: [lost] });
    expect(await login({ replace: true })).toMatchObject({ status: "synced" });
    expect(await repo.entries.getAll()).toEqual([theirs]);
    expect(server.rows("u2").map((r) => r.id)).not.toContain(lost.id);
  });

  it("AC-5 새 계정의 기록을 받지 못하면 지우기를 골랐어도 기기 기록과 주인이 그대로다", async () => {
    for (const replace of [false, true]) {
      const { server, login, snapshot } = await switched();
      const before = await snapshot();
      const down: SyncRepository = { push: server.forUser("u2").push, pull: () => Promise.reject(new Error("offline")) };
      await expect(login({ replace }, down)).rejects.toThrow("offline");
      expect(await snapshot()).toEqual(before);
    }
  });

  it("AC-2 새 계정의 기록을 받는 사이 다른 탭에서 쓴 기록이 있으면 지우지 않고 묻는다", async () => {
    const { server, repo, login } = await switched();
    const late = createEntry(deps, { mood: 1 });
    const remote = server.forUser("u2");
    const slow: SyncRepository = { ...remote, pull: async (cursor) => (await repo.write({ entries: [late] }), remote.pull(cursor)) };
    expect(await login({}, slow)).toEqual({ status: "other_account" });
    expect((await repo.entries.getAll()).map((e) => e.id)).toContain(late.id);
  });

  it("AC-4 받는 사이 로그아웃했으면 기기 기록을 지우지 않는다", async () => {
    const { server, repo, snapshot } = await switched();
    const before = await snapshot();
    const cleared = vi.fn();
    await runSync({ repo, remote: server.forUser("u2"), userId: "u2", now: deps.now, isCurrent: () => false, onLocalChanged: () => {}, onCleared: cleared });
    expect(cleared).not.toHaveBeenCalled();
    expect(await snapshot()).toEqual(before);
  });

  it("AC-4 처음 붙는 계정에 올리다 실패해도 주인이 남아, 다른 계정으로 로그인하면 섞지 않고 묻는다", async () => {
    const server = fakeServer();
    const guest = createEntry(deps, { mood: 3 });
    const repo = createMemoryRepository({ entries: [guest] });
    const down: SyncRepository = { pull: server.forUser("u1").pull, push: () => Promise.reject(new Error("offline")) };
    await expect(sync(repo, down, { consent: true })).rejects.toThrow("offline");
    expect(await sync(repo, server.forUser("u2"), { userId: "u2", consent: true })).toEqual({ status: "other_account" });
    expect(server.rows("u2")).toEqual([]);
    // 같은 계정으로 다시 맞추면 올리기를 다시 묻지 않고 이어 간다
    expect(await sync(repo, server.forUser("u1"))).toMatchObject({ status: "synced", pushed: 1 });
  });

  it("AC-4 새 계정의 기록으로 바꾸다 실패해도 새 계정이 주인이라, 다음에 처음 붙는 기기로 이어 맞춘다", async () => {
    const { server, repo, theirs, login } = await switched();
    const remote = server.forUser("u2");
    const write = repo.write.bind(repo);
    repo.write = () => Promise.reject(new Error("quota"));
    await expect(login({}, remote)).rejects.toThrow("quota");
    expect(await repo.syncState.owner()).toEqual({ userId: "u2" });
    repo.write = write;
    tick(1);
    // 그사이 기기에서 만든 기본 프로필이 계정 것을 덮지 않는다
    await repo.write({ profiles: [updateProfile(undefined, {}, deps)] });
    expect(await login()).toMatchObject({ status: "synced" });
    expect(await repo.entries.getAll()).toEqual([theirs]);
    expect((await repo.profiles.getAll()).map((p) => p.character)).toEqual(["yuzu"]);
  });
});
