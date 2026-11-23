import { describe, expect, it } from "vitest";
import {
  canAddDailyEntry,
  computeStreak,
  focusMaxTempSegments,
  focusTempSegments,
  lengthCm,
  milestoneProgress,
  milestonesCrossed,
  orderSegments,
  pickRecall,
  rollFriendVisit,
  rollPattern,
  weeklyReport,
  weekRange,
} from "../src";
import { entry, segment } from "./fixtures";

const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++] ?? 0;
};

describe("AC-1 프로토타입 DOMAIN과 같은 결과", () => {
  it("AC-1 길이는 남은 마디 수 × 5cm", () => {
    const deleted = segment("2026-11-01", { deletedAt: "2026-11-02T00:00:00.000Z" });
    expect(lengthCm([segment("2026-11-01"), segment("2026-11-02"), deleted])).toBe(10);
  });

  it("AC-1 마일스톤 진행과 넘은 목표", () => {
    expect(milestoneProgress(0)).toMatchObject({ next: { id: "sausage" }, prevCm: 0, remainingCm: 15, ratio: 0 });
    expect(milestoneProgress(40)).toMatchObject({ next: { id: "baguette" }, prevCm: 15, remainingCm: 25, ratio: 0.5 });
    expect(milestoneProgress(2500)).toEqual({ next: null, prevCm: 2500, remainingCm: 0, ratio: 1 });
    expect(milestonesCrossed(10, 70).map((m) => m.id)).toEqual(["sausage", "baguette"]);
    expect(milestonesCrossed(15, 20)).toEqual([]);
  });

  it("AC-1 스트릭: 어제까지 이어지면 지키고, 하루 비면 끊긴다", () => {
    const days = ["2026-11-20", "2026-11-21", "2026-11-21", "2026-11-23"].map((d) => entry(d));
    expect(computeStreak([], "2026-11-24")).toEqual({ current: 0, longest: 0 });
    expect(computeStreak(days, "2026-11-24")).toEqual({ current: 1, longest: 2, lastActiveDate: "2026-11-23" });
    expect(computeStreak(days, "2026-11-25").current).toBe(0);
  });

  it("AC-1 스트릭은 월말·윤일을 이어서 세고 예시·지운 기록은 세지 않는다", () => {
    const leap = ["2024-02-28", "2024-02-29", "2024-03-01"].map((d) => entry(d));
    expect(computeStreak(leap, "2024-03-01").current).toBe(3);
    const year = [entry("2026-12-31"), entry("2027-01-01")];
    expect(computeStreak(year, "2027-01-02").current).toBe(2);
    const ignored = [entry("2026-11-23", 3, { isSample: true }), entry("2026-11-24", 3, { deletedAt: "2026-11-24T01:00:00.000Z" })];
    expect(computeStreak(ignored, "2026-11-24")).toEqual({ current: 0, longest: 0 });
  });

  it("AC-1 무늬: epic 5%, rare 17%, 나머지는 기분 무늬, 기분이 없으면 지그재그", () => {
    expect(rollPattern(seq([0.01, 0.5]))).toEqual({ rarity: "epic", patternId: "rainbow" });
    expect(rollPattern(seq([0.1]), 5)).toEqual({ rarity: "rare", patternId: "hearts" });
    expect(rollPattern(seq([0.3]), 1)).toEqual({ rarity: "common", patternId: "wave" });
    expect(rollPattern(seq([0.9]))).toEqual({ rarity: "common", patternId: "zigzag" });
    expect([rollFriendVisit(() => 0.11), rollFriendVisit(() => 0.12)]).toEqual([true, false]);
  });

  it("AC-1 기록 마디는 하루 하나, 예시는 세지 않고 지운 기록은 센다", () => {
    expect(canAddDailyEntry([entry("2026-11-24", 3, { isSample: true })], "2026-11-24")).toEqual({ ok: true });
    const deleted = entry("2026-11-24", 3, { deletedAt: "2026-11-24T02:00:00.000Z" });
    expect(canAddDailyEntry([deleted], "2026-11-24")).toEqual({ ok: false, reason: "already_today" });
    expect(canAddDailyEntry([entry("2026-11-23")], "2026-11-24")).toEqual({ ok: true });
  });

  it("AC-1 타이머 임시 마디: 최소 2개, 300초에 1개, 지난 만큼 줄어든다", () => {
    expect(focusMaxTempSegments(30)).toBe(2);
    expect(focusMaxTempSegments(1500)).toBe(5);
    expect(focusTempSegments(1500, 750)).toBe(2.5);
    expect([focusTempSegments(1500, -10), focusTempSegments(1500, 9999)]).toEqual([5, 0]);
  });

  it("AC-1 주간 리포트: 월요일 시작, 해를 넘는 주", () => {
    expect(weekRange("2026-11-29")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(weekRange("2027-01-01")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    const report = weeklyReport(
      {
        entries: [entry("2026-12-28", 5), entry("2026-12-29", 5), entry("2027-01-01", 2), entry("2026-12-27", 1)],
        segments: [segment("2026-12-27"), segment("2026-12-28"), segment("2027-01-01")],
        timers: [],
      },
      "2027-01-01",
    );
    expect(report).toMatchObject({ grownCm: 10, entryCount: 3, moodCounts: [0, 1, 0, 0, 2], longestStreakInWeek: 2, totalCm: 15 });
  });
});

describe("허리 순서와 회상", () => {
  it("마디는 만든 시각, 같으면 id 순서로 놓인다", () => {
    const a = segment("2026-11-24", { createdAt: "2026-11-24T10:00:00.000Z" });
    const b = segment("2026-11-23", { createdAt: "2026-11-23T10:00:00.000Z" });
    const c = segment("2026-11-23", { createdAt: "2026-11-23T10:00:00.000Z", id: "00000000-0000-4000-8000-000000000000" });
    expect(orderSegments([a, b, c]).map((s) => s.id)).toEqual([c.id, b.id, a.id]);
  });

  it("회상: 3월 31일의 한 달 전은 2월 말일이다", () => {
    const feb = entry("2026-02-28", 4, { note: "2월의 끝" });
    expect(pickRecall([feb], "2026-03-31")).toMatchObject({ kind: "month", date: "2026-02-28" });
  });

  it("회상: 1년 전을 먼저 보고, 한 줄이 없거나 지운 기록은 건너뛴다", () => {
    const entries = [
      entry("2025-11-24", 2),
      entry("2026-10-24", 3, { note: "지움", deletedAt: "2026-10-25T00:00:00.000Z" }),
      entry("2026-11-17", 5, { note: "일주일 전" }),
    ];
    expect(pickRecall(entries, "2026-11-24")).toMatchObject({ kind: "week", entry: { note: "일주일 전" } });
    expect(pickRecall([...entries, entry("2025-11-24", 1, { note: "작년" })], "2026-11-24")?.kind).toBe("year");
    expect(pickRecall([], "2026-11-24")).toBeNull();
    const later = entry("2025-11-24", 4, { note: "나중", createdAt: "2025-11-24T22:00:00.000Z" });
    expect(pickRecall([later, entry("2025-11-24", 1, { createdAt: "2025-11-24T09:00:00.000Z" })], "2026-11-24")?.entry.note).toBe("나중");
  });
});
