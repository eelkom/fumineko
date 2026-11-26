import { MOODS, SEGMENT_CM, type Mood, type NoteId } from "./constants";
import { isCrisisDay } from "./crisis";
import { addDays, weekdayMon0, weekdaySun0, type LocalDate } from "./localDate";
import { latestEntryByDate, noteHistory } from "./note";
import { isActive } from "./records";
import type { Entry, Segment, TimerSession } from "./schema";
import { computeStreak } from "./streak";

export interface ReportData {
  entries: readonly Entry[];
  segments: readonly Segment[];
  timers: readonly TimerSession[];
}

/** 월요일에 시작하는 주 */
export function weekRange(today: LocalDate): { start: LocalDate; end: LocalDate } {
  const start = addDays(today, -weekdayMon0(today));
  return { start, end: addDays(start, 6) };
}

/** 오늘이 든 달의 1일과 말일 */
export function monthRange(today: LocalDate): { start: LocalDate; end: LocalDate } {
  const start = `${today.slice(0, 8)}01`;
  let end = start;
  for (let d = start; d.slice(0, 7) === start.slice(0, 7); d = addDays(d, 1)) end = d;
  return { start, end };
}

const datesBetween = (start: LocalDate, end: LocalDate): LocalDate[] => {
  const out: LocalDate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
};

/**
 * 후미가 온 날. 예시가 아닌 마디와 기록 중 가장 이른 날이고, 지운 것도 넣는다(지운 날이 오기 전 날로 바뀌지 않게).
 * 아무것도 없으면 오늘이다.
 */
export function arrivalDate(data: Pick<ReportData, "entries" | "segments">, today: LocalDate): LocalDate {
  let first = today;
  for (const e of data.entries) if (!e.isSample && e.localDate < first) first = e.localDate;
  for (const s of data.segments) if (!s.isSample && s.earnedLocalDate < first) first = s.earnedLocalDate;
  return first;
}

/** 기록한 날, 쉬는 날, 후미가 오기 전, 아직 기록하지 않은 오늘, 앞으로 올 날 */
export type DayState = "recorded" | "rested" | "before" | "today" | "future";

/** 기록한 날은 늘 그날 기분이 있고, 쪽지는 위기 신호가 보인 날이면 없다(쪽지 대신 도움받을 곳 카드를 받는다) */
export type DayCell =
  | { date: LocalDate; state: "recorded"; mood: Mood; noteId?: NoteId }
  | { date: LocalDate; state: Exclude<DayState, "recorded"> };

/**
 * 날짜마다 칸 상태. 기록하지 않은 지난 날은 실패가 아니라 쉬는 날이고,
 * 후미가 오기 전 날과 아직 기록하지 않은 오늘은 쉬는 날로 보지 않는다.
 */
export function dayCells(dates: readonly LocalDate[], data: ReportData, today: LocalDate): DayCell[] {
  const byDate = latestEntryByDate(data.entries);
  const notes = noteHistory(data.entries);
  const arrived = arrivalDate(data, today);
  return dates.map((date): DayCell => {
    const e = byDate.get(date);
    if (e) {
      const noteId = isCrisisDay(data.entries, date) ? undefined : notes.get(date);
      return noteId ? { date, state: "recorded", mood: e.mood, noteId } : { date, state: "recorded", mood: e.mood };
    }
    if (date > today) return { date, state: "future" };
    if (date === today) return { date, state: "today" };
    if (date < arrived) return { date, state: "before" };
    return { date, state: "rested" };
  });
}

/** 칸들을 날 단위로 센다. 기분 개수는 기분 1~5 순서 */
function countDays(days: readonly DayCell[]) {
  const recorded = days.filter((d) => d.state === "recorded");
  return {
    recordedDays: recorded.length,
    noteCount: recorded.filter((d) => d.state === "recorded" && d.noteId).length,
    moodCounts: MOODS.map((m) => recorded.filter((d) => d.state === "recorded" && d.mood === m).length),
  };
}

export function weeklyReport(data: ReportData, today: LocalDate) {
  const { start, end } = weekRange(today);
  const inWeek = (d: LocalDate | undefined) => d !== undefined && d >= start && d <= end;
  const days = dayCells(datesBetween(start, end), data, today);
  const entries = data.entries.filter((e) => isActive(e) && !e.isSample && inWeek(e.localDate));
  const newSegments = data.segments.filter((s) => isActive(s) && !s.isSample && inWeek(s.earnedLocalDate));
  // 이번 주 가장 늦게 기록한 날이 위기 신호가 보인 날이면 그 앞 쪽지를 끌어오지 않는다
  const last = days.filter((d) => d.state === "recorded").at(-1);
  return {
    start,
    end,
    days,
    ...countDays(days),
    /** 이번 주 가장 늦게 기록한 날의 쪽지 */
    latestNote: last?.state === "recorded" && last.noteId ? { date: last.date, noteId: last.noteId } : null,
    longestStreakInWeek: computeStreak(entries, end).longest,
    grownCm: newSegments.length * SEGMENT_CM,
    newSegments,
    focusCompleted: data.timers.filter((t) => isActive(t) && t.status === "completed" && inWeek(t.endedLocalDate)).length,
  };
}
export type WeeklyReport = ReturnType<typeof weeklyReport>;

/** month가 든 달(기본은 오늘이 든 달)의 달력. 칸 상태는 오늘을 기준으로 정한다 */
export function monthlyReport(data: ReportData, today: LocalDate, month: LocalDate = today) {
  const { start, end } = monthRange(month);
  const days = dayCells(datesBetween(start, end), data, today);
  return {
    start,
    end,
    /** 일요일 시작 달력에서 1일 앞에 둘 빈칸 수 */
    leadingBlanks: weekdaySun0(start),
    days,
    ...countDays(days),
  };
}
export type MonthlyReport = ReturnType<typeof monthlyReport>;
