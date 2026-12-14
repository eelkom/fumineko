import { describe, expect, it } from "vitest";
import { actInYard, createEntry, emptyYard, WIDGET_YARD_HOURS, widgetYardDay, type Entry, type LocalDate, type YardState } from "../src";

// 12-01에 처음 만났다. 12-10은 만난 지 10일째, 12-07은 7일째(셋이 모이는 날)
const FIRST: LocalDate = "2026-12-01";
let n = 0;
const entryAt = (when: Date): Entry => ({
  ...createEntry({ now: () => when, uuid: () => `71000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood: 4 }),
});
const open = (extra: Partial<YardState> = {}): YardState => ({ ...emptyYard(), lastOpenedOn: "2026-12-10", ...extra });
const yard = (state: YardState = open(), entries: Entry[] = []) => ({ state, firstMet: FIRST, entries });
const slotAt = (day: ReturnType<typeof widgetYardDay>, hour: number) => [...day.slots].reverse().find((s) => s.from <= hour)!;

describe("FR-WIDGET-06 마당 위젯의 하루", () => {
  it("AC-5 무대가 바뀌는 때는 자정, 아침 6시, 낮 11시, 저녁 17시, 밤 21시다", () => {
    expect(WIDGET_YARD_HOURS).toEqual([0, 6, 11, 17, 21]);
    expect(widgetYardDay(yard(), "2026-12-10").slots.map((s) => s.from)).toEqual([0, 6, 11, 17, 21]);
  });

  it("AC-2 하늘은 그 시각의 시간대이고, 그날 차례 친구는 아침 6시에 와서 밤 9시에 집에 간다", () => {
    // 10일째는 (10 - 1) % 3 = 0, 소바 차례
    const day = widgetYardDay(yard(), "2026-12-10");
    expect(day.metDay).toBe(10);
    expect(day.slots.map((s) => s.part)).toEqual(["night", "morning", "day", "evening", "night"]);
    expect(day.slots.map((s) => s.friends)).toEqual([[], ["soba"], ["soba"], ["soba"], []]);
  });

  it("AC-2 단골 차례대로 날마다 친구가 바뀌고 셋이 모이는 날에는 셋이 온다", () => {
    expect(slotAt(widgetYardDay(yard(), "2026-12-11"), 12).friends).toEqual(["pote"]);
    expect(slotAt(widgetYardDay(yard(), "2026-12-12"), 12).friends).toEqual(["yuzu"]);
    expect(slotAt(widgetYardDay(yard(), "2026-12-07"), 12).friends).toEqual(["soba", "pote", "yuzu"]);
  });

  it("AC-2 후미 자세는 마당 규칙을 따른다. 그날 봉투를 보내기 전과 뒤, 불 끈 밤", () => {
    const before = widgetYardDay(yard(), "2026-12-10");
    expect(before.slots.map((s) => s.pose)).toEqual(["drowsy", "stretch", "doze", "sunset", "drowsy"]);
    const after = widgetYardDay(yard(open(), [entryAt(new Date(2026, 11, 10, 7))]), "2026-12-10");
    expect(after.slots.map((s) => s.pose)).toEqual(["drowsy", "rest", "nap", "rest", "drowsy"]);
    const off = actInYard(open(), "lightsOff", new Date(2026, 11, 10, 22));
    expect(slotAt(widgetYardDay(yard(off), "2026-12-10"), 22).pose).toBe("sleep");
    // 다음 날 위젯은 그날 아직 보내지 않았다
    expect(slotAt(widgetYardDay(yard(open(), [entryAt(new Date(2026, 11, 10, 7))]), "2026-12-11"), 12).pose).toBe("doze");
  });

  it("AC-2 서운한 동안은 시간대와 상관없이 시무룩하다", () => {
    expect(new Set(widgetYardDay(yard(open({ sulky: true })), "2026-12-10").slots.map((s) => s.pose))).toEqual(new Set(["sulky"]));
  });

  it("AC-3 입힌 머리와 목 옷, 마당 테마를 싣는다. 단골 위젯이라 결제한 적이 없어도 입힌 것을 다 싣는다", () => {
    const worn = open({ wear: { head: "hat", neck: "scarf", yard: "snow" } });
    const day = widgetYardDay(yard(worn), "2026-12-10");
    expect(day.wear).toEqual({ head: "hat", neck: "scarf" });
    expect(day.theme).toBe("snow");
    expect(widgetYardDay(yard(), "2026-12-10")).toMatchObject({ wear: {}, theme: null });
  });

  it("AC-2 단골 마당이라 친구가 와 있는 아침에도 인사 행동이 열렸으면 반갑게 인사한다", () => {
    // 7일째는 무료 마당에도 소바가 오는 날이라 무료 규칙이면 인사하지 않는다
    const greets = open({ level: 9, lastOpenedOn: "2026-12-07" });
    expect(slotAt(widgetYardDay(yard(greets), "2026-12-07"), 6)).toMatchObject({ part: "morning", friends: ["soba", "pote", "yuzu"], pose: "greet" });
  });

  it("AC-4 우표 색은 눈 하늘색, 벚꽃 분홍, 테마 없는 밤 남색, 그 밖에는 노랑이다", () => {
    expect(widgetYardDay(yard(), "2026-12-10").slots.map((s) => s.tone)).toEqual(["night", "yellow", "yellow", "yellow", "night"]);
    expect(new Set(widgetYardDay(yard(open({ wear: { yard: "snow" } })), "2026-12-10").slots.map((s) => s.tone))).toEqual(new Set(["winter"]));
    expect(new Set(widgetYardDay(yard(open({ wear: { yard: "blossom" } })), "2026-12-10").slots.map((s) => s.tone))).toEqual(new Set(["blossom"]));
  });

  it("AC-2 후미를 만나기 전에는 1일째로 센다", () => {
    expect(widgetYardDay({ state: open(), firstMet: null, entries: [] }, "2026-12-10").metDay).toBe(1);
  });
});
