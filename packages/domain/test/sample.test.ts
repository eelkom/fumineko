import { describe, expect, it } from "vitest";
import { HARD_MOOD, SAMPLE_WEEK, createSampleWeek, computeStreak, lengthCm, noteHistory, sampleDayIndex, orderSegments, pickRecall, yearLetterFor } from "../src";
import { entry, fixedDeps, segment } from "./fixtures";

const today = "2026-11-28";
const { deps } = fixedDeps(new Date(2026, 10, 28, 9));
const sample = createSampleWeek(deps, today);

describe("첫 웹 방문 일주일 예시", () => {
  it("AC-1 어제까지 일주일에 봉투 6통과 쉬는 날 하루가 있고, 힘들어 없이 별로야 하루, 한 줄은 이틀이다", () => {
    // 오늘(11-28) 기준 7일 전부터 어제까지, 쉬는 날은 4일 전(11-24)
    expect(sample.entries.map((e) => e.localDate)).toEqual(["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-25", "2026-11-26", "2026-11-27"]);
    const moods = sample.entries.map((e) => e.mood);
    expect(moods).not.toContain(HARD_MOOD);
    expect(moods.filter((m) => m === 2)).toHaveLength(1);
    expect(new Set(moods).size).toBeGreaterThanOrEqual(4);
    expect(SAMPLE_WEEK.filter((d) => d.note)).toHaveLength(2);
  });

  it("AC-1 기록과 마디는 모두 예시로 표시되고, 마디는 그날 기록을 가리키며 날짜 순으로 놓인다", () => {
    expect([...sample.entries, ...sample.segments].every((r) => r.isSample === true)).toBe(true);
    expect(sample.segments.map((s) => s.refId)).toEqual(sample.entries.map((e) => e.id));
    expect(sample.segments.map((s) => s.earnedLocalDate)).toEqual(sample.entries.map((e) => e.localDate));
    expect(orderSegments(sample.segments).map((s) => s.earnedLocalDate)).toEqual([...sample.entries.map((e) => e.localDate)].sort());
  });

  it("AC-1 예시 기록마다 배치의 몇 번째 날인지 찾아 한 줄과 답장 문구를 고른다", () => {
    expect(sample.entries.map((e) => sampleDayIndex(e, today))).toEqual([0, 1, 2, 3, 4, 5]);
    const withNote = sample.entries.filter((e) => SAMPLE_WEEK[sampleDayIndex(e, today) ?? -1]?.note).map((e) => e.localDate);
    expect(withNote).toEqual(["2026-11-21", "2026-11-27"]);
    expect(sampleDayIndex(entry("2026-11-27", 4), today)).toBeUndefined();
    expect(sampleDayIndex(sample.entries[0]!, "2026-11-29")).toBeUndefined();
  });

  it("AC-2 허리 길이 숫자는 예시 마디를 세지 않는다", () => {
    expect(lengthCm([segment("2026-11-01", { source: "gift" }), segment("2026-11-01", { source: "gift" }), ...sample.segments])).toBe(10);
  });

  it("AC-2 회상은 예시 기록의 한 줄을 꺼내지 않는다", () => {
    const week = entry("2026-11-21", 4, { note: "예시 한 줄", isSample: true });
    expect(pickRecall([week], today)).toBeNull();
  });

  it("AC-2 연속 기록, 쪽지, 1년 배달에 예시가 섞이지 않는다", () => {
    expect(computeStreak(sample.entries, today)).toEqual({ current: 0, longest: 0 });
    expect(noteHistory(sample.entries).size).toBe(0);
    const lastYear = entry("2025-11-28", 4, { isSample: true });
    expect(yearLetterFor([lastYear], today)).toBeNull();
  });
});
