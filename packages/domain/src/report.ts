import { MOODS, SEGMENT_CM } from "./constants";
import { addDays, weekdayMon0, type LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry, Segment, TimerSession } from "./schema";
import { computeStreak } from "./streak";

/** 월요일에 시작하는 주 */
export function weekRange(today: LocalDate): { start: LocalDate; end: LocalDate } {
  const start = addDays(today, -weekdayMon0(today));
  return { start, end: addDays(start, 6) };
}

export function weeklyReport(
  data: { entries: readonly Entry[]; segments: readonly Segment[]; timers: readonly TimerSession[] },
  today: LocalDate,
) {
  const { start, end } = weekRange(today);
  const inWeek = (d: LocalDate | undefined) => d !== undefined && d >= start && d <= end;
  const entries = data.entries.filter((e) => isActive(e) && inWeek(e.localDate));
  const segments = data.segments.filter(isActive);
  const newSegments = segments.filter((s) => inWeek(s.earnedLocalDate));
  return {
    start,
    end,
    grownCm: newSegments.length * SEGMENT_CM,
    newSegments,
    entryCount: entries.length,
    /** 기분 1~5 순서의 개수 */
    moodCounts: MOODS.map((m) => entries.filter((e) => e.mood === m).length),
    longestStreakInWeek: computeStreak(entries, end).longest,
    focusCompleted: data.timers.filter((t) => isActive(t) && t.status === "completed" && inWeek(t.endedLocalDate)).length,
    totalCm: segments.length * SEGMENT_CM,
  };
}
export type WeeklyReport = ReturnType<typeof weeklyReport>;
