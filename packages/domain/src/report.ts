import { MOODS, type Mood, type NoteId } from "./constants";
import { isCrisisDay } from "./crisis";
import { addDays, weekdaySun0, type LocalDate } from "./localDate";
import { latestEntryByDate, noteHistory } from "./note";
import { isActive } from "./records";
import type { Entry, Segment, TimerSession } from "./schema";

export interface ReportData {
  entries: readonly Entry[];
  segments: readonly Segment[];
  timers: readonly TimerSession[];
  /** 1년 배달을 받는가. false면 첫날 쪽지도 약속이 아니다. 없으면 받는다 */
  yearLetters?: boolean;
  /** 마지막으로 "오늘은 쉬기"를 누른 날. 오늘이고 오늘 기록이 없으면 오늘도 쉬는 날이다 */
  restedOn?: LocalDate;
}

/** 일요일에 시작하는 주(한국과 일본 달력) */
export function weekRange(today: LocalDate): { start: LocalDate; end: LocalDate } {
  const start = addDays(today, -weekdaySun0(today));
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
 * 후미가 오기 전 날과 아직 기록하지 않은 오늘은 쉬는 날로 보지 않는다. 다만 오늘 "오늘은 쉬기"를 눌렀으면 오늘도 쉬는 날이다.
 */
export function dayCells(dates: readonly LocalDate[], data: ReportData, today: LocalDate): DayCell[] {
  const byDate = latestEntryByDate(data.entries);
  const notes = noteHistory(data.entries, { promise: data.yearLetters ?? true });
  const arrived = arrivalDate(data, today);
  return dates.map((date): DayCell => {
    const e = byDate.get(date);
    if (e) {
      const noteId = isCrisisDay(data.entries, date) ? undefined : notes.get(date);
      return noteId ? { date, state: "recorded", mood: e.mood, noteId } : { date, state: "recorded", mood: e.mood };
    }
    if (date > today) return { date, state: "future" };
    if (date === today) return { date, state: data.restedOn === today ? "rested" : "today" };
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

/**
 * 주간 돌아보기. weekOffset 0은 이번 주 일요일부터 오늘까지(아직 오지 않은 날은 없다), -1은 지난주 일곱 날이다.
 * 숫자는 기록한 날 하나만 센다(기분별 개수, 연속, 늘어난 길이는 세지 않는다).
 */
export function weeklyReport(data: ReportData, today: LocalDate, weekOffset = 0) {
  const { start, end: saturday } = weekRange(addDays(today, weekOffset * 7));
  const end = saturday > today ? today : saturday;
  const days = dayCells(datesBetween(start, end), data, today);
  // 이번 주 가장 늦게 기록한 날이 위기 신호가 보인 날이면 그 앞 쪽지를 끌어오지 않는다
  const last = days.filter((d) => d.state === "recorded").at(-1);
  return {
    start,
    end,
    days,
    recordedDays: days.filter((d) => d.state === "recorded").length,
    /** 이번 주에 받은 마디(작은 무대 그림용이라 예시도 넣는다) */
    segmentIds: data.segments.filter((s) => isActive(s) && s.earnedLocalDate >= start && s.earnedLocalDate <= end).map((s) => s.id),
    /** 이번 주 가장 늦게 기록한 날의 쪽지 */
    latestNote: last?.state === "recorded" && last.noteId ? { date: last.date, noteId: last.noteId } : null,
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

/**
 * 월간 카드에 넣을 그달 간직한 쪽지. report.days는 날짜 오름차순이라 뒤에서부터 본다. 쪽지가 있는 기록한 날 가운데 그날 기록의 쪽지를 간직한 날을 최근 것부터 max장 고른다.
 * 그날 한 줄(line)은 카드가 켤 때만 쓴다.
 */
export function keptNotes(report: MonthlyReport, entries: readonly Entry[], max: number): { date: LocalDate; noteId: NoteId; line?: string }[] {
  const byDate = latestEntryByDate(entries);
  const picked: { date: LocalDate; noteId: NoteId; line?: string }[] = [];
  for (const day of [...report.days].reverse()) {
    if (picked.length >= max) break;
    const entry = byDate.get(day.date);
    if (day.state !== "recorded" || !day.noteId || !entry?.noteKept) continue;
    picked.push({ date: day.date, noteId: day.noteId, ...(entry.note ? { line: entry.note } : {}) });
  }
  return picked;
}
