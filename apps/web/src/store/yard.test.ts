import "fake-indexeddb/auto";
import { currentProfile, type DomainDeps } from "@fumineko/domain";
import { describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { reportError } from "@/platform/reportError";
import { createAppStore } from "./appStore";

vi.mock("@/platform/reportError", () => ({ reportError: vi.fn() }));

function clock(start: Date) {
  let t = start;
  let n = 0;
  const deps: DomainDeps = { now: () => t, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { deps, set: (d: Date) => (t = d) };
}
const yardOf = async (repo: ReturnType<typeof createMemoryRepository>) => currentProfile(await repo.profiles.getAll())?.yard;

describe("후미네 마당 저장", () => {
  it("AC-1 앱을 열면 마당을 오늘로 열고 처음 온 시각을 적는다. 같은 날 다시 열어도 그대로다", async () => {
    const repo = createMemoryRepository();
    const c = clock(new Date(2026, 11, 1, 13, 30));
    await createAppStore(repo, c.deps).getState().init();
    const first = await yardOf(repo);
    expect(first).toMatchObject({ lastOpenedOn: "2026-12-01", log: [{ kind: "arrived", at: new Date(2026, 11, 1, 13, 30).toISOString() }] });
    c.set(new Date(2026, 11, 1, 15));
    await createAppStore(repo, c.deps).getState().init();
    expect(await yardOf(repo)).toEqual(first);
  });

  it("AC-4 마당 화면을 그날 처음 열면 먼저 말을 걸 차례이고, 다시 열면 아니다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 13)).deps);
    await store.getState().init();
    expect(await store.getState().greetYard()).toBe(true);
    expect(await store.getState().greetYard()).toBe(false);
  });

  it("AC-2 오늘 봉투와 쓰다듬기로 마음 한 칸이 차고 쓰다듬은 시각이 남는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 13)).deps);
    await store.getState().init();
    await store.getState().addEntry({ mood: 4 });
    await store.getState().actInYard("pet");
    const yard = await yardOf(repo);
    expect(yard).toMatchObject({ cells: 1, dayDone: ["envelope", "pet"] });
    expect(yard?.log?.map((item) => item.kind)).toEqual(["arrived", "pet"]);
    expect(currentProfile(store.getState().profiles)?.yard).toEqual(yard);
  });

  it("AC-3 이틀 비우고 열면 시무룩하고 낙엽과 편지가 쌓이며, 편지를 읽으면 비운다", async () => {
    const repo = createMemoryRepository();
    const c = clock(new Date(2026, 11, 1, 13));
    await createAppStore(repo, c.deps).getState().init();
    c.set(new Date(2026, 11, 4, 13));
    const store = createAppStore(repo, c.deps);
    await store.getState().init();
    expect(await yardOf(repo)).toMatchObject({ sulky: true, leaves: 2, unreadLetters: 2 });
    await store.getState().readYardLetters();
    expect(await yardOf(repo)).toMatchObject({ unreadLetters: 0 });
  });

  it("AC-5 화면을 연 채 날이 바뀌면 마당을 새 날로 열어 어제 기록을 비운다", async () => {
    const repo = createMemoryRepository();
    const c = clock(new Date(2026, 11, 1, 23));
    const store = createAppStore(repo, c.deps);
    await store.getState().init();
    await store.getState().actInYard("pet");
    c.set(new Date(2026, 11, 2, 0, 5));
    store.getState().refreshToday();
    await store.getState().openYard();
    expect(await yardOf(repo)).toMatchObject({ lastOpenedOn: "2026-12-02" });
    expect((await yardOf(repo))?.log).toBeUndefined();
  });

  it("AC-2 마당을 고치지 못해도 보낸 봉투는 남는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 13)).deps);
    await store.getState().init();
    const write = repo.write.bind(repo);
    repo.write = async (records) => {
      if (records.profiles) throw new Error("boom");
      return write(records);
    };
    const result = await store.getState().addEntry({ mood: 4 });
    expect(result.ok).toBe(true);
    expect(await repo.entries.getAll()).toHaveLength(1);
  });

  it("마당을 열지 못해도 앱은 준비되고, 쓰다듬기나 편지 읽기를 저장하지 못해도 예외 없이 마당은 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 13)).deps);
    const write = repo.write.bind(repo);
    repo.write = async (records) => {
      if (records.profiles) throw new Error("boom");
      return write(records);
    };
    await store.getState().init();
    expect(store.getState().status).toBe("ready");
    await expect(store.getState().actInYard("pet")).resolves.toBeUndefined();
    await expect(store.getState().readYardLetters()).resolves.toBeUndefined();
    expect(await yardOf(repo)).toBeUndefined();
    expect(currentProfile(store.getState().profiles)?.yard).toBeUndefined();
  });

  it("같은 날 다시 열어 바뀐 것이 없으면 프로필을 다시 쓰지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 13)).deps);
    await store.getState().init();
    await store.getState().greetYard();
    let writes = 0;
    const write = repo.write.bind(repo);
    repo.write = async (records) => {
      if (records.profiles) writes++;
      return write(records);
    };
    await store.getState().openYard();
    await store.getState().greetYard();
    expect(writes).toBe(0);
  });

  it("AC-2 꾸미기에서 입은 옷은 저장소에 남아 다시 열어도 그대로이고, 벗으면 그 자리만 비운다", async () => {
    const repo = createMemoryRepository();
    const c = clock(new Date(2026, 11, 14, 13));
    const store = createAppStore(repo, c.deps);
    await store.getState().init();
    await store.getState().wear("head", "hat");
    await store.getState().wear("neck", "greenScarf");
    expect((await yardOf(repo))?.wear).toEqual({ head: "hat", neck: "greenScarf" });
    const again = createAppStore(repo, c.deps);
    await again.getState().init();
    await again.getState().wear("head", null);
    expect((await yardOf(repo))?.wear).toEqual({ neck: "greenScarf" });
  });

  it("AC-2 옷을 저장하지 못하면 화면 상태도 입던 그대로 두고 던지지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 14, 13)).deps);
    await store.getState().init();
    await store.getState().wear("head", "hat");
    repo.write = () => Promise.reject(new Error("quota"));
    await expect(store.getState().wear("head", "beret")).resolves.toBeUndefined();
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat" });
    expect((await yardOf(repo))?.wear).toEqual({ head: "hat" });
  });

  it("AC-8 단골이 마당을 열면 이 계절의 선물을 받고, 결제한 단골이면 결제한 적을 남긴다. 알리면 다시 알리지 않는다", async () => {
    const repo = createMemoryRepository();
    const c = clock(new Date(2026, 11, 14, 13));
    const store = createAppStore(repo, c.deps);
    await store.getState().init();
    await store.getState().keepSeasonGift(false);
    expect(await yardOf(repo)).toMatchObject({ gifts: ["winter-2026"] });
    expect((await yardOf(repo))?.paid).toBeUndefined();
    await store.getState().keepSeasonGift(true);
    expect(await yardOf(repo)).toMatchObject({ gifts: ["winter-2026"], paid: true });
    await store.getState().seeSeasonGift("winter-2026");
    expect((await yardOf(repo))?.giftSeen).toBe("winter-2026");
  });

  it("AC-8 계절 선물을 저장하지 못하면 오류를 알리고 넘어가며, 화면의 마당 상태는 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 11, 14, 13)).deps);
    await store.getState().init();
    const before = store.getState().profiles;
    repo.write = () => Promise.reject(new Error("disk full"));
    vi.mocked(reportError).mockClear();
    await expect(store.getState().keepSeasonGift(true)).resolves.toBeUndefined();
    await expect(store.getState().seeSeasonGift("winter-2026")).resolves.toBeUndefined();
    expect(vi.mocked(reportError).mock.calls.map(([e]) => e.message)).toEqual(["disk full", "disk full"]);
    expect(store.getState().profiles).toBe(before);
  });
});

