import { describe, expect, it } from "vitest";
import {
  GIFT_SEGMENT_IDS,
  MILESTONES,
  canAddDailyEntry,
  computeStreak,
  focusMaxTempSegments,
  focusTempSegments,
  lengthCm,
  milestoneProgress,
  milestonesCrossed,
  orderSegments,
  isLowMood,
  pickRecall,
  patternFor,
} from "../src";
import { entry, segment } from "./fixtures";

describe("AC-1 도메인 규칙", () => {
  it("AC-1 길이는 남은 마디 수 × 5cm", () => {
    const deleted = segment("2026-11-01", { deletedAt: "2026-11-02T00:00:00.000Z" });
    expect(lengthCm([segment("2026-11-01"), segment("2026-11-02"), deleted])).toBe(10);
  });

  it("AC-1 마일스톤 진행과 넘은 목표", () => {
    expect(milestoneProgress(0)).toMatchObject({ next: { id: "pencil" }, prevCm: 0, remainingCm: 10, ratio: 0 });
    expect(milestoneProgress(37.5)).toMatchObject({ next: { id: "baguette" }, prevCm: 10, remainingCm: 27.5, ratio: 0.5 });
    expect(milestoneProgress(2500)).toEqual({ next: null, prevCm: 2500, remainingCm: 0, ratio: 1 });
    expect(milestonesCrossed(5, 70).map((m) => m.id)).toEqual(["pencil", "baguette"]);
    expect(milestonesCrossed(10, 20)).toEqual([]);
  });

  it("AC-3 첫 목표 연필은 10cm라 선물 우표 한 장 뒤 첫 기록에서 바로 연필을 넘는다", () => {
    const gift = segment("2026-11-20", { source: "gift", id: GIFT_SEGMENT_IDS[0] });
    const first = segment("2026-11-21");
    expect(MILESTONES[0]).toMatchObject({ id: "pencil", cm: 10 });
    expect(milestonesCrossed(lengthCm([gift]), lengthCm([gift, first])).map((m) => m.id)).toEqual(["pencil"]);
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
});

describe("허리 순서와 회상", () => {
  it("마디는 만든 시각, 같으면 id 순서로 놓인다", () => {
    const a = segment("2026-11-24", { createdAt: "2026-11-24T10:00:00.000Z" });
    const b = segment("2026-11-23", { createdAt: "2026-11-23T10:00:00.000Z" });
    const c = segment("2026-11-23", { createdAt: "2026-11-23T10:00:00.000Z", id: "00000000-0000-4000-8000-000000000000" });
    expect(orderSegments([a, b, c]).map((s) => s.id)).toEqual([c.id, b.id, a.id]);
  });

  it("AC-1 선물 마디는 기록 마디보다 늦게 만들어졌어도 맨 앞에 놓이고, 나머지는 만든 순서다", () => {
    // 다른 기기가 계정에 붙으며 선물 마디를 늦은 시각으로 다시 올린 경우
    const stamp = segment("2026-11-27", { source: "daily_entry", createdAt: "2026-11-27T03:00:00.000Z" });
    const giftA = segment("2026-11-27", { source: "gift", id: GIFT_SEGMENT_IDS[0], createdAt: "2026-11-27T11:50:00.000Z" });
    const giftB = segment("2026-11-27", { source: "gift", id: GIFT_SEGMENT_IDS[1], createdAt: "2026-11-27T11:50:00.000Z" });
    const later = segment("2026-11-28", { source: "focus_timer", createdAt: "2026-11-28T03:00:00.000Z" });
    expect(orderSegments([later, giftB, stamp, giftA]).map((s) => s.id)).toEqual([giftA.id, giftB.id, stamp.id, later.id]);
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
    expect(pickRecall([...entries, entry("2025-11-24", 2, { note: "작년" })], "2026-11-24")?.kind).toBe("year");
    expect(pickRecall([], "2026-11-24")).toBeNull();
    const later = entry("2025-11-24", 4, { note: "나중", createdAt: "2025-11-24T22:00:00.000Z" });
    expect(pickRecall([later, entry("2025-11-24", 1, { createdAt: "2025-11-24T09:00:00.000Z" })], "2026-11-24")?.entry.note).toBe("나중");
  });

  it("AC-4 회상: 그날 기분이 힘들어였던 한 줄은 꺼내지 않고 다음 후보를 본다", () => {
    const hard = entry("2025-11-24", 1, { note: "많이 힘들었다" });
    const week = entry("2026-11-17", 3, { note: "바람이 차가워졌다" });
    expect(pickRecall([hard, week], "2026-11-24")).toMatchObject({ kind: "week", entry: { note: "바람이 차가워졌다" } });
    expect(pickRecall([hard], "2026-11-24")).toBeNull();
  });
});

describe("AC-3 확률 없는 무늬", () => {
  it("AC-3 무늬는 확률 없이 기분이 정하고, 기분이 없으면 지그재그다", () => {
    expect(([1, 2, 3, 4, 5] as const).map((m) => patternFor(m))).toEqual(
      ["wave", "dots", "stripe", "knit", "hearts"].map((patternId) => ({ rarity: "common", patternId })),
    );
    expect(patternFor()).toEqual({ rarity: "common", patternId: "zigzag" });
  });
});

describe("AC-5 낮은 기분", () => {
  it("AC-5 힘들어와 별로야만 낮은 기분이다", () => {
    expect(([1, 2, 3, 4, 5] as const).map(isLowMood)).toEqual([true, true, false, false, false]);
  });
});
