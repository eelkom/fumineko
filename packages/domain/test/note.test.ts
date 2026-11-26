import { describe, expect, it } from "vitest";
import { addDays, MILESTONES, NOTE_POOLS, NOTE_RECENT_EXCLUDE, isBigMilestone, noteFor, noteHistory, notePool, softDelete, type Mood } from "../src";
import { entry } from "./fixtures";

const comfort: readonly string[] = NOTE_POOLS.comfort;
const days = (from: string, n: number, mood: (i: number) => Mood) => Array.from({ length: n }, (_, i) => entry(addDays(from, i), mood(i)));

describe("AC-1 하루에 쪽지는 한 장이다", () => {
  it("AC-1 기록한 날마다 쪽지가 하나이고 기록하지 않은 날은 없다", () => {
    const entries = days("2026-11-01", 5, () => 4);
    const history = noteHistory(entries);
    expect([...history.keys()]).toEqual(entries.map((e) => e.localDate));
    expect(noteFor(entries, "2026-11-06")).toBeNull();
  });

  it("AC-1 같은 날 기록을 고쳐도 그날 쪽지는 한 장이고, 같은 풀 안에서 고치면 바뀌지 않는다", () => {
    const before = days("2026-11-01", 3, () => 2);
    const edited = before.map((e, i) => (i === 2 ? { ...e, mood: 1 as Mood, note: "고침", updatedAt: "2026-11-03T12:00:00.000Z" } : e));
    expect(noteHistory(edited).size).toBe(3);
    expect(noteFor(edited, "2026-11-03")).toBe(noteFor(before, "2026-11-03"));
  });

  it("AC-1 예시 기록과 지운 기록은 쪽지를 받지 않는다", () => {
    const sample = entry("2026-11-01", 4, { isSample: true });
    const gone = softDelete(entry("2026-11-02", 4), new Date("2026-11-02T10:00:00.000Z"));
    expect(noteHistory([sample, gone]).size).toBe(0);
  });

  it("AC-1 어느 기기에서 계산해도 같은 쪽지다(난수를 쓰지 않는다)", () => {
    const entries = days("2026-10-01", 30, (i) => ((i % 5) + 1) as Mood);
    expect([...noteHistory(entries)]).toEqual([...noteHistory([...entries].reverse())]);
  });
});

describe("AC-2 기분에 맞춘 쪽지", () => {
  it.each([1, 2, 3] as const)("AC-2 기분 %i인 날은 위로 풀에서만 고른다", (mood) => {
    expect(notePool(mood)).toEqual(NOTE_POOLS.comfort);
    for (const id of noteHistory(days("2026-01-01", 120, () => mood)).values()) expect(comfort).toContain(id);
  });

  it("AC-2 좋아와 최고야인 날은 함께 기뻐하는 쪽지도 나온다", () => {
    expect(notePool(4)).toEqual([...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]);
    const ids = [...noteHistory(days("2026-01-01", 120, (i) => (i % 2 ? 4 : 5))).values()];
    expect(ids.some((id) => !comfort.includes(id))).toBe(true);
  });
});

describe("AC-3 최근에 받은 쪽지는 다시 나오지 않는다", () => {
  it("AC-3 제외 장수는 위로 풀보다 작다", () => {
    expect(NOTE_RECENT_EXCLUDE).toBeLessThan(NOTE_POOLS.comfort.length);
  });

  it.each([2, 5] as const)("AC-3 기분 %i로 매일 기록해도 최근 쪽지와 겹치지 않는다", (mood) => {
    const ids = [...noteHistory(days("2026-01-01", 90, () => mood)).values()];
    ids.forEach((id, i) => expect(ids.slice(Math.max(0, i - NOTE_RECENT_EXCLUDE), i), `${i}번째 날`).not.toContain(id));
  });

  it("AC-3 건너뛴 날이 있어도 기록한 날끼리 센다", () => {
    const entries = [0, 3, 4, 9, 10, 11, 20, 21, 30].map((d) => entry(addDays("2026-02-01", d), 3));
    const ids = [...noteHistory(entries).values()];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("AC-5 작은 목표와 큰 목표", () => {
  it("AC-5 버스와 고래만 큰 목표다", () => {
    expect(MILESTONES.filter(isBigMilestone).map((m) => m.id)).toEqual(["bus", "whale"]);
  });
});
