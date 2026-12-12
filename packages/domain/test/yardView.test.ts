import { describe, expect, it } from "vitest";
import {
  actInYard,
  createEntry,
  envelopeInYard,
  emptyYard,
  greetYard,
  openYard,
  visitYard,
  yardLog,
  yardSpeech,
  yardStatus,
  type Entry,
  type LocalDate,
  type YardScene,
  type YardState,
} from "../src";

const FIRST: LocalDate = "2026-12-01";
let n = 0;
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);
const entryAt = (when: Date, extra: Partial<Entry> = {}): Entry => ({
  ...createEntry({ now: () => when, uuid: () => `60000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood: 4 }),
  ...extra,
});
const scene = (state: YardState, now: Date, entries: Entry[] = [], firstMet: LocalDate | null = FIRST): YardScene => ({ state, now, firstMet, entries });

describe("AC-4 먼저 거는 말", () => {
  it("AC-4 처음 온 날 그날 처음 열면 마당을 소개하고, 같은 날 다시 열면 시간대 말을 한다", () => {
    const now = at(2026, 12, 1, 13, 30);
    const first = greetYard(openYard(undefined, "2026-12-01"), "2026-12-01");
    expect(first.first).toBe(true);
    expect(yardSpeech(scene(first.state, now), first.first)).toEqual({ key: "firstDay" });
    const again = greetYard(first.state, "2026-12-01");
    expect(again.first).toBe(false);
    expect(yardSpeech(scene(again.state, now), again.first)).toEqual({ key: "time", part: "day", index: 1 });
    expect(yardSpeech(scene(again.state, now), true)).toEqual({ key: "firstDay" });
  });

  it("AC-4 AC-6 무료 친구가 오는 날 친구가 있는 시각이면 친구가 놀러 왔다고 말하고, 집에 간 밤에는 시간대 말이다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-07" as LocalDate };
    expect(yardSpeech(scene(state, at(2026, 12, 7, 12)), true)).toEqual({ key: "friend", friend: "soba" });
    expect(yardSpeech(scene(state, at(2026, 12, 7, 22)), true)).toEqual({ key: "anniversary", day: 7 });
    expect(yardSpeech(scene(state, at(2026, 12, 7, 22)), false)).toEqual({ key: "time", part: "night", index: 1 });
  });

  it("AC-3 AC-4 이틀 비우고 돌아온 날은 반가워하고, 처음 쓰다듬은 뒤에는 다시 와 줘서 좋다고 한다", () => {
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05", cells: 2 }, "2026-12-09");
    const now = at(2026, 12, 9, 13, 30);
    expect(yardSpeech(scene(back, now), true)).toEqual({ key: "returned" });
    const petted = actInYard(back, "pet", now);
    expect(yardSpeech(scene(petted, now), true)).toEqual({ key: "recovered" });
    expect(yardSpeech(scene(petted, now), false)).toEqual({ key: "time", part: "day", index: 0 });
  });

  it("AC-4 불을 끈 밤에는 다른 말보다 잘 자라고 한다", () => {
    const night = at(2026, 12, 9, 23, 20);
    const off = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09", sulky: true }, "lightsOff", night);
    expect(yardSpeech(scene(off, night), true)).toEqual({ key: "sleep" });
  });

  it("AC-4 시간대 말은 만난 지 N일로 고르고 같은 날 같은 시간대면 늘 같다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-09" as LocalDate, speechOn: "2026-12-09" as LocalDate };
    expect(yardSpeech(scene(state, at(2026, 12, 9, 7)), false)).toEqual({ key: "time", part: "morning", index: 0 });
    expect(yardSpeech(scene(state, at(2026, 12, 9, 18)), false)).toEqual({ key: "time", part: "evening", index: 0 });
    expect(yardSpeech(scene(state, at(2026, 12, 10, 18)), false)).toEqual({ key: "time", part: "evening", index: 1 });
  });
});

describe("AC-3 지금 후미는, 마음 칸 설명, 아래 안내", () => {
  it("AC-3 돌아온 날은 반갑게 맞아 주고 마음 칸은 서운했다고 말하며, 쓰다듬은 뒤에는 다시 물들었다고 한다", () => {
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05", cells: 2 }, "2026-12-09");
    const now = at(2026, 12, 9, 13, 30);
    expect(yardStatus(scene(back, now))).toEqual({ doing: { key: "returned" }, heart: { key: "sulky" }, footer: { key: "tidy" } });
    const petted = actInYard(back, "pet", now);
    expect(yardStatus(scene(petted, now))).toEqual({ doing: { key: "recovered" }, heart: { key: "recovered" }, footer: { key: "tidy" } });
  });

  it("AC-1 처음 온 날은 마당 구경, 1단계, 노는 법 안내다", () => {
    const now = at(2026, 12, 1, 13, 30);
    expect(yardStatus(scene(openYard(undefined, "2026-12-01"), now))).toEqual({ doing: { key: "firstDay" }, heart: { key: "level", level: 1 }, footer: { key: "firstDay" } });
  });

  it("AC-6 친구가 와 있으면 친구와 함께 있고, 친구에게 말을 걸 수 있다고 안내한다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-07" as LocalDate };
    expect(yardStatus(scene(state, at(2026, 12, 7, 12, 40)))).toEqual({ doing: { key: "withFriend", friend: "soba" }, heart: { key: "level", level: 1 }, footer: { key: "friend", friend: "soba" } });
  });

  it("AC-2 불을 끈 밤에는 자는 중이고 마음이 찼다고 말하며, 불을 안 끈 밤은 시간대 상태다", () => {
    const night = at(2026, 12, 9, 23, 20);
    const base = { ...emptyYard(), lastOpenedOn: "2026-12-09" as LocalDate };
    expect(yardStatus(scene(actInYard(base, "lightsOff", night), night))).toEqual({ doing: { key: "sleeping" }, heart: { key: "lightsOff" }, footer: { key: "sleeping" } });
    expect(yardStatus(scene(base, night))).toEqual({ doing: { key: "time", part: "night" }, heart: { key: "level", level: 1 }, footer: { key: "play" } });
  });

  it("AC-2 낙엽이 남아 있으면 쓸어 달라고 안내한다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-09" as LocalDate, leaves: 1 };
    expect(yardStatus(scene(state, at(2026, 12, 9, 13))).footer).toEqual({ key: "tidy" });
  });
});

describe("AC-2 AC-5 마당 일과 오늘 후미네 기록", () => {
  it("AC-5 처음 온 날은 첫 봉투와 처음 온 시각을 적고, 세 줄이 안 차면 소바가 올 날로 채운다", () => {
    const now = at(2026, 12, 1, 13, 30);
    const envelope = entryAt(at(2026, 12, 1, 13, 20));
    const state = visitYard(openYard(undefined, "2026-12-01"), now, FIRST);
    expect(yardLog(scene(state, now, [envelope]))).toEqual([
      { when: { kind: "at", at: envelope.createdAt }, what: { key: "envelopeFirst" } },
      { when: { kind: "at", at: now.toISOString() }, what: { key: "arrived" } },
      { when: { kind: "onDay", day: 7 }, what: { key: "friendComing", friend: "soba" } },
    ]);
  });

  it("AC-5 돌아온 날은 어제까지 쉰 날과 어제 다녀간 친구, 우체통 편지를 적는다", () => {
    const now = at(2026, 12, 9, 13, 30);
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05" }, "2026-12-09");
    const entries = [entryAt(at(2026, 12, 5, 21))];
    expect(yardLog(scene(back, now, entries))).toEqual([
      { when: { kind: "untilYesterday" }, what: { key: "rested", n: 3 } },
      { when: { kind: "dayBefore" }, what: { key: "friendVisited", friend: "soba" } },
      { when: { kind: "now" }, what: { key: "letters", n: 3 } },
    ]);
  });

  it("AC-5 하루 쉰 어제는 어제로 적고, 예시 기록과 만나기 전 날은 쉰 날로 세지 않는다", () => {
    const now = at(2026, 12, 3, 9);
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-03" as LocalDate };
    const entries = [entryAt(at(2026, 12, 1, 21)), entryAt(at(2026, 12, 2, 21), { isSample: true })];
    expect(yardLog(scene(state, now, entries))[0]).toEqual({ when: { kind: "yesterday" }, what: { key: "rested", n: 1 } });
    expect(yardLog(scene(state, now, [], "2026-12-03"))[0]?.what.key).not.toBe("rested");
  });

  it("AC-5 오늘 일은 시각 순서다. 오늘 봉투가 첫 봉투가 아니면 봉투를 받고 자랐다고 적는다", () => {
    const now = at(2026, 12, 9, 20);
    const pet = at(2026, 12, 9, 7, 50);
    const envelope = entryAt(at(2026, 12, 9, 8, 12));
    const s = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09" }, "pet", pet);
    const today = yardLog(scene(s, now, [entryAt(at(2026, 12, 8, 21)), envelope])).filter((r) => r.when.kind === "at");
    expect(today).toEqual([
      { when: { kind: "at", at: pet.toISOString() }, what: { key: "pet" } },
      { when: { kind: "at", at: envelope.createdAt }, what: { key: "envelope" } },
    ]);
  });
});

describe("AC-2 AC-4 AC-5 경계", () => {
  it("AC-4 시무룩한 날 다시 열면 반가워하지 않고 시간대 말을 하며, 쓰다듬기만 한 날은 마음이 돌아왔다고 하지 않는다", () => {
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05" }, "2026-12-09");
    const now = at(2026, 12, 9, 13);
    expect(yardSpeech(scene(back, now), false)).toEqual({ key: "time", part: "day", index: 0 });
    const petted = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09" }, "pet", now);
    expect(yardSpeech(scene(petted, now), false)).toEqual({ key: "time", part: "day", index: 0 });
    expect(yardStatus(scene(petted, now)).doing).toEqual({ key: "time", part: "day" });
  });

  it("AC-5 만난 첫날부터 보내지 않았으면 그날도 쉰 날로 세고, 아직 만나지 않았으면 세지 않는다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-03" as LocalDate };
    const now = at(2026, 12, 3, 9);
    expect(yardLog(scene(state, now, [], "2026-12-02"))[0]).toEqual({ when: { kind: "yesterday" }, what: { key: "rested", n: 1 } });
    expect(yardLog(scene(state, now, [], null)).map((r) => r.what.key)).toEqual(["friendComing"]);
  });

  it("AC-5 오늘 예시 기록은 봉투로 적지 않는다", () => {
    const now = at(2026, 12, 3, 9);
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-03" as LocalDate };
    const rows = yardLog(scene(state, now, [entryAt(at(2026, 12, 2, 9)), entryAt(at(2026, 12, 3, 8), { isSample: true })]));
    expect(rows.map((r) => r.what.key)).toEqual(["friendComing"]);
  });

  it("AC-5 AC-6 친구가 오는 날은 다음 친구를 채우고, 마지막 친구가 온 뒤로는 채우지 않는다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-07" as LocalDate };
    const now = at(2026, 12, 7, 9);
    const sent = [1, 2, 3, 4, 5, 6].map((d) => entryAt(at(2026, 12, d, 9)));
    expect(yardLog(scene(state, now, sent)).at(-1)).toEqual({ when: { kind: "onDay", day: 30 }, what: { key: "friendComing", friend: "pote" } });
    const late = { ...emptyYard(), lastOpenedOn: "2027-04-01" as LocalDate };
    expect(yardLog(scene(late, at(2027, 4, 1, 9), [entryAt(at(2027, 3, 31, 9))]))).toEqual([]);
  });
});

describe("AC-4 계절, 기념일, 단계 오른 날", () => {
  it("AC-4 특별한 날이 아니면 그날 처음 열 때 계절 인사를 하고, 같은 날 다시 열면 시간대 말이다", () => {
    const state = { ...emptyYard(), lastOpenedOn: "2026-12-09" as LocalDate };
    expect(yardSpeech(scene(state, at(2026, 12, 9, 9)), true)).toEqual({ key: "season", season: "winter", index: 0 });
    expect(yardSpeech(scene({ ...state, lastOpenedOn: "2027-04-10" }, at(2027, 4, 10, 9)), true)).toEqual({ key: "season", season: "spring", index: 2 });
    expect(yardSpeech(scene(state, at(2026, 12, 9, 9)), false)).toEqual({ key: "time", part: "morning", index: 0 });
  });

  it("AC-4 단계가 오른 날은 그 이야기를 하고 오늘 후미네에 지금 단계를 적는다", () => {
    const now = at(2026, 12, 9, 13);
    const full = { ...emptyYard(), lastOpenedOn: "2026-12-09" as LocalDate, cells: 4 };
    const up = envelopeInYard(actInYard(full, "pet", now), entryAt(now), now);
    expect(up.level).toBe(1);
    expect(up.log?.map((item) => item.kind)).toEqual(["pet", "levelUp"]);
    expect(yardSpeech(scene(up, now), true)).toEqual({ key: "levelUp" });
    expect(yardSpeech(scene(up, now), false)).toEqual({ key: "time", part: "day", index: 0 });
    expect(yardLog(scene(up, now, [entryAt(now)])).find((r) => r.what.key === "levelUp")?.what).toEqual({ key: "levelUp", level: 2 });
  });

  it("AC-4 단계가 오르지 않은 봉투는 아무것도 적지 않는다", () => {
    const now = at(2026, 12, 9, 13);
    expect(envelopeInYard(undefined, entryAt(now), now).log).toBeUndefined();
  });
});

describe("AC-2 AC-5 자정을 넘긴 밤", () => {
  it("AC-2 자정을 넘겨 불을 끄면 그 밤 내내 잠들어 있고 아침에 깬다", () => {
    const base = { ...emptyYard(), lastOpenedOn: "2026-12-10" as LocalDate };
    const off = actInYard(base, "lightsOff", at(2026, 12, 10, 0, 30));
    expect(yardSpeech(scene(off, at(2026, 12, 10, 3)), false)).toEqual({ key: "sleep" });
    expect(yardStatus(scene(off, at(2026, 12, 10, 3))).doing).toEqual({ key: "sleeping" });
    expect(yardStatus(scene(off, at(2026, 12, 10, 7))).doing).toEqual({ key: "time", part: "morning" });
  });

  it("AC-5 자정을 넘겨 화면을 연 채면 어제 적은 일은 오늘 후미네와 말에 섞이지 않는다", () => {
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05", cells: 2 }, "2026-12-09");
    const petted = actInYard(back, "pet", at(2026, 12, 9, 23));
    const now = at(2026, 12, 10, 0, 10);
    expect(yardSpeech(scene(petted, now), true)).toEqual({ key: "season", season: "winter", index: 1 });
    expect(yardLog(scene(petted, now)).some((r) => r.when.kind === "at")).toBe(false);
  });
});

describe("AC-6 친구가 온 줄", () => {
  it("AC-6 친구가 놀러 온 시각을 친구 이름과 함께 오늘 후미네에 적는다", () => {
    const noon = at(2026, 12, 7, 12, 40);
    const state = visitYard(openYard({ ...emptyYard(), lastOpenedOn: "2026-12-06" }, "2026-12-07"), noon, FIRST);
    const sent = [1, 2, 3, 4, 5, 6].map((d) => entryAt(at(2026, 12, d, 9)));
    expect(yardLog(scene(state, noon, sent))[0]).toEqual({ when: { kind: "at", at: noon.toISOString() }, what: { key: "friend", friend: "soba" } });
  });
});
