import "fake-indexeddb/auto";
import { createGiftSegments, currentCharacter, GIFT_SEGMENT_IDS, handoffFor, softDelete, type DomainDeps } from "@fumineko/domain";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, openIndexedDbRepository, type WebRepository } from "@/platform/storage";
import { createAppStore } from "./appStore";
import { startDayWatch } from "./dayWatch";

function clock(start: Date) {
  let t = start;
  let n = 0;
  const deps: DomainDeps = {
    now: () => t,
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  };
  return { deps, set: (d: Date) => (t = d) };
}
const opened: WebRepository[] = [];
afterEach(() => {
  opened.splice(0).forEach((r) => r.close());
  vi.useRealTimers();
});

describe("앱 스토어", () => {
  it("AC-1 처음 열면 선물 우표 한 장(마디 하나)을 저장하고, 두 번 열어도 하나다", async () => {
    const repo = createMemoryRepository();
    const { deps } = clock(new Date(2026, 10, 24, 9));
    for (let i = 0; i < 2; i++) {
      const store = createAppStore(repo, deps);
      expect(store.getState().status).toBe("loading");
      await store.getState().init();
      expect(store.getState()).toMatchObject({ status: "ready", today: "2026-11-24" });
    }
    expect((await repo.segments.getAll()).map((s) => s.id)).toEqual([GIFT_SEGMENT_IDS[0]]);
  });

  it("AC-2 예전에 받은 선물 마디 두 개는 열어도 지우거나 새로 만들지 않고 그대로 둔다", async () => {
    const { deps } = clock(new Date(2026, 10, 20, 9));
    const [first] = createGiftSegments(deps);
    const old = [first!, { ...first!, id: GIFT_SEGMENT_IDS[1] }];
    const repo = createMemoryRepository({ segments: old });
    const store = createAppStore(repo, clock(new Date(2026, 11, 1, 9)).deps);
    await store.getState().init();
    expect(store.getState().segments.map((s) => s.id)).toEqual([...GIFT_SEGMENT_IDS]);
    expect((await repo.segments.getAll()).map((s) => s.id)).toEqual([...GIFT_SEGMENT_IDS]);
  });

  it("AC-3 기분을 고르고 기록하면 마디가 하나 늘고 저장소에 남는다. 같은 날 두 번째는 늘지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const first = await store.getState().addEntry({ mood: 4, note: "산책" });
    expect(first.ok).toBe(true);
    expect(store.getState().lastAddedSegmentId).toBe(first.ok ? first.segment.id : null);
    expect(store.getState().segments).toHaveLength(2);
    expect(await repo.entries.getAll()).toHaveLength(1);
    expect(await repo.segments.getAll()).toHaveLength(2);
    expect(await store.getState().addEntry({ mood: 1 })).toEqual({ ok: false, reason: "already_today" });
    expect(await repo.segments.getAll()).toHaveLength(2);
  });

  it("오늘 기록을 고치면 기분과 한 줄만 바뀌고 마디는 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const added = await store.getState().addEntry({ mood: 2, note: "비" });
    if (!added.ok) throw new Error("not added");
    await store.getState().editEntry(added.entry.id, { mood: 5, note: "개었다" });
    expect(store.getState().entries[0]).toMatchObject({ mood: 5, note: "개었다" });
    expect((await repo.entries.getAll())[0]).toMatchObject({ mood: 5, note: "개었다" });
    expect(store.getState().segments).toHaveLength(2);
  });

  it("AC-7 쪽지를 간직하면 저장소에 남고 풀면 빠진다. AC-5 힘들어 날 1년 뒤 받기를 켜면 기록에 남는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const added = await store.getState().addEntry({ mood: 1, yearLetter: true });
    if (!added.ok) throw new Error("not added");
    expect((await repo.entries.getAll())[0]).toMatchObject({ yearLetter: true });
    await store.getState().keepNote(added.entry.id, true);
    expect(store.getState().entries[0]).toMatchObject({ noteKept: true });
    expect((await repo.entries.getAll())[0]).toMatchObject({ noteKept: true, yearLetter: true });
    await store.getState().keepNote(added.entry.id, false);
    expect((await repo.entries.getAll())[0]).not.toHaveProperty("noteKept");
    expect(await store.getState().keepNote("00000000-0000-4000-8000-00000000ffff", true)).toEqual({ ok: false, reason: "not_found" });
  });

  it("AC-2 기분을 고치면 그날 기록 마디의 무늬도 새 기분 무늬가 되어 저장된다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const added = await store.getState().addEntry({ mood: 1 });
    if (!added.ok) throw new Error("not added");
    await store.getState().editEntry(added.entry.id, { mood: 4 });
    const pattern = (list: readonly { id: string; patternId: string }[]) => list.find((x) => x.id === added.segment.id)?.patternId;
    expect(pattern(store.getState().segments)).toBe("knit");
    expect(pattern(await repo.segments.getAll())).toBe("knit");
  });

  it("AC-2 기분이 그대로면 마디를 쓰지 않고, 다른 탭에서 지운 마디는 무늬를 바꾸지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const added = await store.getState().addEntry({ mood: 1 });
    if (!added.ok) throw new Error("not added");
    const writes: unknown[] = [];
    const write = repo.write.bind(repo);
    repo.write = (batch) => {
      writes.push(batch);
      return write(batch);
    };
    await store.getState().editEntry(added.entry.id, { mood: 1, note: "같은 기분" });
    expect(writes.at(-1)).not.toHaveProperty("segments");
    // 다른 탭이 그 마디를 지웠다(저장소에만 있다)
    await write({ segments: [{ ...added.segment, deletedAt: "2026-11-24T12:30:00.000Z" }] });
    await store.getState().editEntry(added.entry.id, { mood: 4 });
    const stored = (await repo.segments.getAll()).find((s) => s.id === added.segment.id);
    expect(stored?.patternId).toBe(added.segment.patternId);
  });

  it("AC-1 오늘은 쉬기를 누르면 프로필에 오늘이 남고 마디는 그대로다. AC-2 기록하기로 거두면 지워진다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const before = store.getState().segments.length;
    await store.getState().restToday();
    expect(store.getState().profiles[0]?.restedOn).toBe("2026-11-24");
    expect((await repo.profiles.getAll())[0]?.restedOn).toBe("2026-11-24");
    expect(store.getState().segments).toHaveLength(before);
    await store.getState().unrestToday();
    expect(store.getState().profiles[0]).not.toHaveProperty("restedOn");
    // 쉬기를 누른 뒤에도 같은 날 그대로 기록할 수 있다
    await store.getState().restToday();
    const added = await store.getState().addEntry({ mood: 4 });
    expect(added.ok).toBe(true);
  });

  it("저장에 실패하면 화면 상태를 바꾸지 않고 오류를 알린다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    repo.write = () => Promise.reject(new Error("quota"));
    await expect(store.getState().addEntry({ mood: 3 })).rejects.toThrow("quota");
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().segments).toHaveLength(1);
  });

  it("AC-5 자정이 지나면 오늘이 바뀌고 다음 날 다시 기록할 수 있다", async () => {
    vi.useFakeTimers();
    const c = clock(new Date(2026, 11, 31, 23, 59, 30));
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
    const store = createAppStore(createMemoryRepository(), c.deps);
    await store.getState().init();
    await store.getState().addEntry({ mood: 3 });
    const stop = startDayWatch(store, c.deps.now);
    c.set(new Date(2027, 0, 1, 0, 0, 2));
    vi.advanceTimersByTime(31_000);
    expect(store.getState().today).toBe("2027-01-01");
    expect((await store.getState().addEntry({ mood: 4 })).ok).toBe(true);
    stop();
  });

  it("AC-5 탭이 다시 보이면 오늘을 다시 계산한다", async () => {
    const c = clock(new Date(2026, 10, 24, 23));
    const store = createAppStore(createMemoryRepository(), c.deps);
    await store.getState().init();
    const stop = startDayWatch(store, c.deps.now);
    c.set(new Date(2026, 10, 26, 8));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(store.getState().today).toBe("2026-11-26");
    stop();
  });

  it("AC-4 두 탭에서 기록하면 서로의 기록이 보이고 어느 쪽도 사라지지 않는다", async () => {
    const tabA = await openIndexedDbRepository("store-tabs");
    const tabB = await openIndexedDbRepository("store-tabs");
    opened.push(tabA, tabB);
    const day1 = clock(new Date(2026, 10, 24, 9));
    const storeA = createAppStore(tabA, day1.deps);
    const storeB = createAppStore(tabB, clock(new Date(2026, 10, 24, 9)).deps);
    await storeA.getState().init();
    await storeB.getState().init();
    await storeA.getState().addEntry({ mood: 5 });
    await vi.waitFor(() => expect(storeB.getState().entries).toHaveLength(1));
    // B는 A의 기록을 보고 같은 날 마디를 또 만들지 않는다
    expect(await storeB.getState().addEntry({ mood: 1 })).toEqual({ ok: false, reason: "already_today" });
    expect(storeB.getState().segments).toHaveLength(2);
    expect(storeA.getState().segments).toHaveLength(2);
  });

  it("AC-3 두 번 빠르게 눌러도 같은 날 마디는 하나만 생긴다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const [a, b] = await Promise.all([store.getState().addEntry({ mood: 4 }), store.getState().addEntry({ mood: 4 })]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(await repo.segments.getAll()).toHaveLength(2);
  });

  it("init을 여러 번 불러도 한 번만 읽고 다른 탭 구독도 하나다", async () => {
    const repo = createMemoryRepository();
    const subscribe = vi.spyOn(repo, "subscribe");
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 9)).deps);
    await Promise.all([store.getState().init(), store.getState().init()]);
    await store.getState().init();
    expect(subscribe).toHaveBeenCalledTimes(1);
    store.getState().dispose();
  });

  it("찾지 못한 기록을 고치면 not_found를 돌려주고 상태와 저장소를 바꾸지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    expect(await store.getState().editEntry("00000000-0000-4000-8000-00000000ffff", { mood: 5 })).toEqual({ ok: false, reason: "not_found" });
    expect(await repo.entries.getAll()).toEqual([]);
  });

  it("다른 탭이 지운 기록은 고치지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps);
    await store.getState().init();
    const added = await store.getState().addEntry({ mood: 2 });
    if (!added.ok) throw new Error("not added");
    await repo.write({ entries: [softDelete(added.entry, new Date(2026, 10, 24, 22))] });
    await store.getState().reload();
    expect(await store.getState().editEntry(added.entry.id, { mood: 5 })).toEqual({ ok: false, reason: "not_found" });
  });

  it("AC-2 캐릭터를 바꿔도 마디와 기록은 그대로이고, AC-3 다시 열면 고른 캐릭터가 남는다", async () => {
    const repo = createMemoryRepository();
    const { deps } = clock(new Date(2026, 10, 26, 9));
    const store = createAppStore(repo, deps);
    await store.getState().init();
    await store.getState().addEntry({ mood: 4, note: "산책" });
    expect(currentCharacter(store.getState().profiles)).toBe("fumi");
    const before = { entries: store.getState().entries, segments: store.getState().segments };

    await store.getState().chooseCharacter("yuzu");
    expect(currentCharacter(store.getState().profiles)).toBe("yuzu");
    expect({ entries: store.getState().entries, segments: store.getState().segments }).toEqual(before);
    expect({ entries: await repo.entries.getAll(), segments: await repo.segments.getAll() }).toEqual(before);

    const reopened = createAppStore(repo, deps);
    await reopened.getState().init();
    expect(currentCharacter(reopened.getState().profiles)).toBe("yuzu");
  });
});

describe("활성화 이벤트", () => {
  const recorder = () => {
    const events: { name: string; props: unknown }[] = [];
    const kept: unknown[] = [];
    const track = (name: string, props: unknown) => void events.push({ name, props });
    return { events, kept, analytics: { track, rememberFirstTouch: (utm: unknown, page: unknown) => void kept.push([utm, page]) } };
  };

  it("AC-4 처음 열 때만 그날의 채널과 소재를 앱에서 처음 연 것으로 기기에 남긴다", async () => {
    const repo = createMemoryRepository();
    const { deps } = clock(new Date(2026, 10, 24, 9));
    const first = recorder();
    const utm = { channel: "search", creative: "none" } as const;
    await createAppStore(repo, deps, first.analytics, { inApp: false, linked: false, handoff: null, utm }).getState().init();
    const again = recorder();
    await createAppStore(repo, deps, again.analytics, { inApp: false, linked: false, handoff: null, utm }).getState().init();
    expect(first.kept).toEqual([[utm, "app"]]);
    expect(again.kept).toEqual([]);
  });

  it("AC-3 처음 열 때만 첫 방문을 남기고, 다시 열면 남기지 않는다", async () => {
    const repo = createMemoryRepository();
    const { deps } = clock(new Date(2026, 10, 24, 9));
    const first = recorder();
    await createAppStore(repo, deps, first.analytics).getState().init();
    const again = recorder();
    await createAppStore(repo, deps, again.analytics).getState().init();
    expect(first.events).toEqual([{ name: "app_first_opened", props: { in_app: false, src: "direct", channel: "direct", creative: "none" } }]);
    expect(again.events).toEqual([]);
  });

  it("AC-3 두 탭이 함께 처음 열어도 첫 방문은 한 번이고, 다른 탭 때문에 다시 읽을 때는 남기지 않는다", async () => {
    const repo = createMemoryRepository();
    const a = recorder();
    const b = recorder();
    const storeA = createAppStore(repo, clock(new Date(2026, 10, 24, 9)).deps, a.analytics);
    const storeB = createAppStore(repo, clock(new Date(2026, 10, 24, 9)).deps, b.analytics);
    await Promise.all([storeA.getState().init(), storeB.getState().init()]);
    await storeB.getState().reload();
    expect([...a.events, ...b.events]).toEqual([{ name: "app_first_opened", props: { in_app: false, src: "direct", channel: "direct", creative: "none" } }]);
  });

  it("AC-3 기록하면 기록한 날 수, 연속, 한 줄 여부와 넘은 목표를 남기고 한 줄 본문은 싣지 않는다", async () => {
    const repo = createMemoryRepository();
    const { events, analytics } = recorder();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps, analytics);
    await store.getState().init();
    await store.getState().addEntry({ mood: 4, note: "비밀 산책 코스" });
    expect(events.slice(1)).toEqual([
      { name: "entry_created", props: { recorded_days: 1, streak: 1, has_note: true } },
      { name: "milestone_reached", props: { milestone: "pencil" } },
    ]);
    expect(JSON.stringify(events)).not.toContain("비밀 산책 코스");
  });

  it("AC-3 같은 날 두 번째와 저장 실패에는 남기지 않는다", async () => {
    const repo = createMemoryRepository();
    const { events, analytics } = recorder();
    const store = createAppStore(repo, clock(new Date(2026, 10, 24, 21)).deps, analytics);
    await store.getState().init();
    await store.getState().addEntry({ mood: 3 });
    const count = events.length;
    await expect(store.getState().addEntry({ mood: 3 })).resolves.toEqual({ ok: false, reason: "already_today" });
    expect(events).toHaveLength(count);

    const failing = recorder();
    const other = createMemoryRepository();
    const next = createAppStore(other, clock(new Date(2026, 10, 24, 21)).deps, failing.analytics);
    await next.getState().init();
    other.write = () => Promise.reject(new Error("quota"));
    await expect(next.getState().addEntry({ mood: 3 })).rejects.toThrow("quota");
    expect(failing.events.map((e) => e.name)).toEqual(["app_first_opened"]);
  });
});

describe("로그인 권유 표시", () => {
  it("AC-1 보인 날을 한 번만 세고, 닫으면 그날 닫은 것으로 남는다", async () => {
    // 쓸 때마다 시계가 흐른다(같은 시각이면 두 프로필의 동률을 직렬화로 가른다)
    let ms = 0;
    const events: { name: string; props: unknown }[] = [];
    const tracker = { track: (name: string, props: unknown) => void events.push({ name, props }) } as never;
    const store = createAppStore(createMemoryRepository(), { now: () => new Date(2026, 10, 27, 21, 0, 0, ++ms), uuid: () => crypto.randomUUID() }, tracker);
    await store.getState().init();
    await store.getState().noteLoginPromptShown();
    await store.getState().noteLoginPromptShown();
    await store.getState().closeLoginPrompt();
    expect(store.getState().profiles[0]).toMatchObject({ loginPromptOn: "2026-11-27", loginPromptCount: 1, loginPromptClosedOn: "2026-11-27" });
    // AC-7 몇 번째 권유인지 한 번만 남긴다
    expect(events.filter((e) => e.name.startsWith("login_prompt"))).toEqual([
      { name: "login_prompt_shown", props: { attempt: 1 } },
      { name: "login_prompt_dismissed", props: {} },
    ]);
  });

  it("옮기기 안내가 보인 날을 한 번 남긴다", async () => {
    const store = createAppStore(createMemoryRepository(), clock(new Date(2026, 10, 27, 21)).deps);
    await store.getState().init();
    await store.getState().noteMoveOutHintShown();
    expect(store.getState().profiles[0]).toMatchObject({ moveOutHintOn: "2026-11-27" });
  });
});

describe("이어받기 링크로 연 바깥 브라우저", () => {
  const recorder = () => {
    const events: { name: string; props: unknown }[] = [];
    const kept: unknown[] = [];
    const track = (name: string, props: unknown) => void events.push({ name, props });
    return { events, kept, analytics: { track, rememberFirstTouch: (utm: unknown, page: unknown) => void kept.push([utm, page]) } };
  };
  const at = new Date(2026, 10, 28, 21);
  const sentFromInApp = async () => {
    const inApp = createAppStore(createMemoryRepository(), clock(at).deps);
    await inApp.getState().init();
    await inApp.getState().addEntry({ mood: 4, note: "비밀 산책 코스" });
    const s = inApp.getState();
    return handoffFor(s, s.today)!;
  };

  it("AC-5 AC-6 처음 열면 오늘 봉투와 마디가 들어오고, 이어받기로 온 앱 안 브라우저 아닌 첫 방문을 남긴다", async () => {
    const handoff = await sentFromInApp();
    const { events, analytics } = recorder();
    const store = createAppStore(createMemoryRepository(), clock(at).deps, analytics, { inApp: false, linked: true, handoff });
    await store.getState().init();
    const s = store.getState();
    expect(s.entries).toEqual(handoff.entries);
    expect(s.segments.filter((seg) => seg.source === "daily_entry")).toEqual(handoff.segments);
    expect(events).toEqual([
      { name: "app_first_opened", props: { in_app: false, src: "handoff", channel: "direct", creative: "none" } },
      { name: "handoff_received", props: { added: true } },
    ]);
    expect(JSON.stringify(events)).not.toContain("비밀 산책 코스");
  });

  it("AC-5 같은 링크를 다시 열어도 봉투와 마디는 하나씩이다", async () => {
    const handoff = await sentFromInApp();
    const repo = createMemoryRepository();
    await createAppStore(repo, clock(at).deps, undefined, { inApp: false, linked: true, handoff }).getState().init();
    const { events, analytics } = recorder();
    const again = createAppStore(repo, clock(at).deps, analytics, { inApp: false, linked: true, handoff });
    await again.getState().init();
    expect(again.getState().entries).toHaveLength(1);
    expect(again.getState().segments.filter((seg) => seg.source === "daily_entry")).toHaveLength(1);
    expect(events).toEqual([{ name: "handoff_received", props: { added: false } }]);
  });

  it("AC-5 봉투를 쓰지 못해도 앱은 열리고, 망가진 링크로 온 것도 이어받기로 센다", async () => {
    const handoff = await sentFromInApp();
    const repo = createMemoryRepository();
    const write = repo.write.bind(repo);
    repo.write = (batch) => (batch.entries ? Promise.reject(new Error("quota")) : write(batch));
    const { events, analytics } = recorder();
    const store = createAppStore(repo, clock(at).deps, analytics, { inApp: false, linked: true, handoff });
    await store.getState().init();
    expect(store.getState().status).toBe("ready");
    expect(store.getState().entries).toEqual([]);
    expect(events.at(-1)).toEqual({ name: "handoff_received", props: { added: false } });

    const broken = recorder();
    await createAppStore(createMemoryRepository(), clock(at).deps, broken.analytics, { inApp: false, linked: true, handoff: null }).getState().init();
    expect(broken.events).toEqual([
      { name: "app_first_opened", props: { in_app: false, src: "handoff", channel: "direct", creative: "none" } },
      { name: "handoff_received", props: { added: false } },
    ]);
  });

  it("AC-2 이어받기로 온 첫 방문은 링크가 이은 채널과 소재를 남긴다", async () => {
    const { events, analytics } = recorder();
    const utm = { channel: "tiktok", creative: "b" } as const;
    await createAppStore(createMemoryRepository(), clock(at).deps, analytics, { inApp: false, linked: true, handoff: null, utm }).getState().init();
    expect(events[0]).toEqual({ name: "app_first_opened", props: { in_app: false, src: "handoff", channel: "tiktok", creative: "b" } });
  });

  it("AC-6 앱 안 브라우저에서 처음 열면 in_app이 참이다", async () => {
    const { events, analytics } = recorder();
    await createAppStore(createMemoryRepository(), clock(at).deps, analytics, { inApp: true, linked: false, handoff: null }).getState().init();
    expect(events).toEqual([{ name: "app_first_opened", props: { in_app: true, src: "direct", channel: "direct", creative: "none" } }]);
  });
});

describe("일주일 예시", () => {
  const today = new Date(2026, 10, 28, 9);
  const open = async (repo: WebRepository, track = vi.fn()) => {
    const store = createAppStore(repo, clock(today).deps, { track, rememberFirstTouch: vi.fn() }, undefined, { sampleWeek: true });
    await store.getState().init();
    return store;
  };
  const sampleCount = (store: Awaited<ReturnType<typeof open>>) => ({
    entries: store.getState().entries.filter((e) => e.isSample).length,
    segments: store.getState().segments.filter((s) => s.isSample).length,
  });

  it("AC-1 AC-2 처음 열면 예시 일주일이 보이지만 저장소에는 선물 마디만 쓴다", async () => {
    const repo = createMemoryRepository();
    const store = await open(repo);
    expect(store.getState().sample).toEqual({ mode: "first", on: "2026-11-28" });
    expect(sampleCount(store)).toEqual({ entries: 6, segments: 6 });
    expect(await repo.entries.getAll()).toEqual([]);
    expect((await repo.segments.getAll()).map((s) => s.id)).toEqual([GIFT_SEGMENT_IDS[0]]);
  });

  it("AC-2 다른 탭 때문에 다시 읽어도 예시는 남고 여전히 저장소에 없다", async () => {
    const repo = createMemoryRepository();
    const store = await open(repo);
    await store.getState().reload();
    expect(sampleCount(store)).toEqual({ entries: 6, segments: 6 });
    expect(await repo.entries.getAll()).toEqual([]);
  });

  it("AC-2 AC-4 첫 봉투를 보내도 저장소와 분석에는 실기록만 가고, 첫 답장 시트를 닫으면 예시가 걷힌다", async () => {
    const repo = createMemoryRepository();
    const track = vi.fn();
    const store = await open(repo, track);
    const added = await store.getState().addEntry({ mood: 4 });
    expect(added.ok).toBe(true);
    expect(await repo.entries.getAll()).toHaveLength(1);
    expect(track).toHaveBeenCalledWith("entry_created", expect.objectContaining({ recorded_days: 1, streak: 1 }));
    // 답장 시트를 닫기 전까지는 예시가 남는다
    expect(sampleCount(store)).toEqual({ entries: 6, segments: 6 });
    store.getState().replySheetClosed();
    expect(store.getState().sample).toBeNull();
    expect(sampleCount(store)).toEqual({ entries: 0, segments: 0 });
    expect(store.getState().segments).toHaveLength(2);
  });

  it("AC-4 쪽지를 끈 사람은 봉투를 보낸 순간 예시가 걷힌다", async () => {
    const store = await open(createMemoryRepository());
    await store.getState().setNotesEnabled(false);
    await store.getState().addEntry({ mood: 3 });
    expect(store.getState().sample).toBeNull();
    expect(sampleCount(store)).toEqual({ entries: 0, segments: 0 });
  });

  it("AC-4 봉투가 있는 저장소를 다시 열면 예시가 돌아오지 않는다", async () => {
    const repo = createMemoryRepository();
    await (await open(repo)).getState().addEntry({ mood: 5 });
    const again = await open(repo);
    expect(again.getState().sample).toBeNull();
    expect(sampleCount(again)).toEqual({ entries: 0, segments: 0 });
  });

  it("AC-4 다른 탭이 첫 봉투를 보내 다시 읽으면 이 탭의 예시도 걷힌다", async () => {
    const repo = createMemoryRepository();
    const mine = await open(repo);
    await (await open(repo)).getState().addEntry({ mood: 4 });
    await mine.getState().reload();
    expect(mine.getState().sample).toBeNull();
    expect(sampleCount(mine)).toEqual({ entries: 0, segments: 0 });
  });

  it("AC-5 다시 보기는 실기록이 있는 날을 빼고 예시를 보이며, 저장소에 쓰지 않고, 접기로 걷힌다", async () => {
    const repo = createMemoryRepository();
    const { deps, set } = clock(new Date(2026, 10, 27, 9));
    const first = createAppStore(repo, deps, undefined, undefined, { sampleWeek: true });
    await first.getState().init();
    await first.getState().addEntry({ mood: 2 });
    set(today);
    const store = createAppStore(repo, deps, undefined, undefined, { sampleWeek: true });
    await store.getState().init();
    store.getState().showSample();
    expect(store.getState().sample).toEqual({ mode: "replay", on: "2026-11-28" });
    const sampleDays = store.getState().entries.filter((e) => e.isSample).map((e) => e.localDate);
    expect(sampleDays).toHaveLength(5);
    expect(sampleDays).not.toContain("2026-11-27");
    expect(await repo.entries.getAll()).toHaveLength(1);
    // 다시 보기 중에는 답장 시트를 닫아도 걷히지 않고 접기로만 걷힌다
    store.getState().replySheetClosed();
    expect(store.getState().sample?.mode).toBe("replay");
    store.getState().foldSample();
    expect(sampleCount(store)).toEqual({ entries: 0, segments: 0 });
  });
});

describe("재방문 이벤트", () => {
  const memory = () => {
    const kept = new Map<string, string>();
    return { recall: (k: string) => kept.get(k) ?? null, remember: (k: string, v: string) => void kept.set(k, v) };
  };
  const recorder = () => {
    const events: { name: string; props: unknown }[] = [];
    const kept: unknown[] = [];
    const track = (name: string, props: unknown) => void events.push({ name, props });
    return { events, kept, analytics: { track, rememberFirstTouch: (utm: unknown, page: unknown) => void kept.push([utm, page]) } };
  };
  const visits = (events: { name: string; props: unknown }[]) => events.filter((e) => e.name === "app_visited").map((e) => e.props);

  it("AC-3 같은 날 다시 열어도 한 번이고, 날이 바뀐 뒤 열면 지난 날수를 남긴다", async () => {
    const repo = createMemoryRepository();
    const visitMemory = memory();
    const day1 = recorder();
    await createAppStore(repo, clock(new Date(2026, 10, 24, 9)).deps, day1.analytics, undefined, { visitMemory }).getState().init();
    const sameDay = recorder();
    await createAppStore(repo, clock(new Date(2026, 10, 24, 22)).deps, sameDay.analytics, undefined, { visitMemory }).getState().init();
    const day2 = recorder();
    await createAppStore(repo, clock(new Date(2026, 10, 25, 8)).deps, day2.analytics, undefined, { visitMemory }).getState().init();
    const day8 = recorder();
    await createAppStore(repo, clock(new Date(2026, 11, 1, 8)).deps, day8.analytics, undefined, { visitMemory }).getState().init();
    expect(visits(day1.events)).toEqual([{ days_since_first: 0 }]);
    expect(visits(sameDay.events)).toEqual([]);
    expect(visits(day2.events)).toEqual([{ days_since_first: 1 }]);
    expect(visits(day8.events)).toEqual([{ days_since_first: 7 }]);
  });

  it("AC-3 탭을 연 채 자정이 지나 오늘이 바뀌면 그날 방문을 한 번 남긴다", async () => {
    const { deps, set } = clock(new Date(2026, 10, 24, 23, 59));
    const { events, analytics } = recorder();
    const store = createAppStore(createMemoryRepository(), deps, analytics, undefined, { visitMemory: memory() });
    await store.getState().init();
    set(new Date(2026, 10, 25, 0, 1));
    store.getState().refreshToday();
    store.getState().refreshToday();
    expect(visits(events)).toEqual([{ days_since_first: 0 }, { days_since_first: 1 }]);
  });

  it("AC-3 기기 기억이 막혀 읽지도 쓰지도 못해도 같은 탭에서는 하루 한 번이다", async () => {
    const { deps, set } = clock(new Date(2026, 10, 24, 9));
    const { events, analytics } = recorder();
    const store = createAppStore(createMemoryRepository(), deps, analytics, undefined, { visitMemory: { recall: () => null, remember: () => {} } });
    await store.getState().init();
    store.getState().refreshToday();
    set(new Date(2026, 10, 25, 9));
    store.getState().refreshToday();
    expect(visits(events)).toEqual([{ days_since_first: 0 }, { days_since_first: 1 }]);
  });

  it("AC-3 기기 기억을 주지 않으면(테스트, Storybook) 방문을 남기지 않는다", async () => {
    const { events, analytics } = recorder();
    await createAppStore(createMemoryRepository(), clock(new Date(2026, 10, 24, 9)).deps, analytics).getState().init();
    expect(visits(events)).toEqual([]);
  });
});
