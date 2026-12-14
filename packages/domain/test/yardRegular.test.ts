import { describe, expect, it } from "vitest";
import { createEntry, emptyYard, fumiPose, openYard, visitYard, yardLog, yardSpeech, yardStatus, type Entry, type LocalDate, type YardScene, type YardState } from "../src";

const FIRST: LocalDate = "2026-12-01";
let n = 0;
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);
const entryAt = (when: Date): Entry => createEntry({ now: () => when, uuid: () => `70000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood: 4 });
const scene = (state: YardState, now: Date, regular: boolean, entries: Entry[] = []): YardScene => ({ state, now, firstMet: FIRST, entries, regular });
const opened = (today: LocalDate) => openYard({ ...emptyYard(), lastOpenedOn: today }, today);

describe("AC-1 단골 마당의 날마다 친구", () => {
  it("AC-1 단골은 그날 차례 친구가 먼저 말을 걸고, 지금 후미는과 아래 안내도 그 친구다", () => {
    const noon = at(2026, 12, 2, 12);
    const s = scene(opened("2026-12-02"), noon, true);
    expect(yardSpeech(s, true)).toEqual({ key: "friend", friend: "pote" });
    expect(yardStatus(s).doing).toEqual({ key: "withFriend", friend: "pote" });
    expect(yardStatus(s).footer).toEqual({ key: "friend", friend: "pote" });
  });

  it("AC-1 무료는 같은 날 친구가 없고, 단골도 밤 9시가 되면 친구가 집에 간다", () => {
    expect(yardSpeech(scene(opened("2026-12-02"), at(2026, 12, 2, 12), false), true).key).not.toBe("friend");
    expect(yardStatus(scene(opened("2026-12-02"), at(2026, 12, 2, 21), true)).footer.key).not.toBe("friend");
  });

  it("AC-1 셋이 모이는 날에는 차례의 첫 친구가 먼저 말을 건다", () => {
    expect(yardSpeech(scene(opened("2026-12-14"), at(2026, 12, 14, 10), true), true)).toEqual({ key: "friend", friend: "soba" });
  });

  it("AC-1 단골 기록에는 날마다 오는 친구의 지난 방문과 다음에 올 친구를 적지 않는다", () => {
    const now = at(2026, 12, 8, 22);
    const sent = [entryAt(at(2026, 12, 8, 9))];
    const free = yardLog(scene(opened("2026-12-08"), now, false, sent));
    expect(free.some((row) => row.what.key === "friendVisited" || row.what.key === "friendComing")).toBe(true);
    const regular = yardLog(scene(opened("2026-12-08"), now, true, sent));
    expect(regular.some((row) => row.what.key === "friendVisited" || row.what.key === "friendComing")).toBe(false);
  });

  it("AC-1 단골 마당에 처음 온 친구는 만난 친구에 더하고 그 시각을 적는다. 다시 와도 한 번이다", () => {
    const noon = at(2026, 12, 2, 12);
    const once = visitYard(opened("2026-12-02"), noon, FIRST, { regular: true });
    expect(once.friendsMet).toEqual(["pote"]);
    expect(once.log).toEqual([{ at: noon.toISOString(), kind: "friend", friend: "pote" }]);
    expect(visitYard(once, at(2026, 12, 2, 15), FIRST, { regular: true })).toEqual(once);
  });

  it("AC-1 친구가 집에 간 시각에 처음 열면 만난 친구에만 더하고, 모이는 날에는 셋 모두 더한다", () => {
    const late = visitYard(opened("2026-12-03"), at(2026, 12, 3, 22), FIRST, { regular: true });
    expect(late.friendsMet).toEqual(["yuzu"]);
    expect(late.log).toBeUndefined();
    const gathered = visitYard(opened("2026-12-07"), at(2026, 12, 7, 10), FIRST, { regular: true });
    expect(gathered.friendsMet).toEqual(["soba", "pote", "yuzu"]);
    expect(gathered.log?.map((item) => item.friend)).toEqual(["soba", "pote", "yuzu"]);
  });

  it("AC-1 이미 만난 차례 친구는 다시 적지 않고, 처음 만난 친구만 적는다", () => {
    const noon = at(2026, 12, 9, 12);
    const state = visitYard({ ...opened("2026-12-09"), friendsMet: ["yuzu"] }, noon, FIRST, { regular: true });
    expect(state.friendsMet).toEqual(["yuzu", "soba"]);
    expect(state.log).toBeUndefined();
  });

  it("AC-1 처음 온 날은 다른 일이 먼저 적혀 있어도 온 시각을 적는다", () => {
    const noon = at(2026, 12, 1, 12);
    const state = visitYard({ ...opened("2026-12-01"), log: [{ at: at(2026, 12, 1, 9).toISOString(), kind: "pet" }] }, noon, FIRST, { regular: true });
    expect(state.log?.map((item) => item.kind)).toEqual(["pet", "arrived", "friend"]);
  });

  it("AC-1 친구가 와 있는 단골 아침에도 마중이 열렸으면 후미는 마당 문 앞에서 기다린다", () => {
    const morning = at(2026, 12, 2, 8);
    expect(fumiPose(scene({ ...opened("2026-12-02"), level: 4 }, morning, true))).toBe("greet");
    expect(fumiPose(scene({ ...opened("2026-12-02"), level: 3 }, morning, true))).not.toBe("greet");
  });

  it("AC-1 후미를 만나기 전에는 단골이어도 친구를 세지 않는다", () => {
    expect(visitYard(emptyYard(), at(2026, 12, 2, 12), null, { regular: true }).friendsMet).toBeUndefined();
  });

  it("AC-3 단골이 아니면 무료 친구 날만 센다", () => {
    expect(visitYard(opened("2026-12-02"), at(2026, 12, 2, 12), FIRST).friendsMet).toBeUndefined();
  });
});
