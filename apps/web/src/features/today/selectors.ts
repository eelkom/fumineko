import {
  activeEntriesById,
  addDays,
  countedEntries,
  dayCells,
  orderSegments,
  sampleDayIndex,
  withSampleDays,
  type ReportData,
  type Entry,
  type LocalDate,
  type Mood,
  type Rarity,
  type Segment,
} from "@fumineko/domain";

/**
 * 저장된 레코드에서 오늘 화면이 그릴 값을 만든다. 모두 순수 함수라 컴포넌트는 useMemo로 감싸 부른다.
 * 규칙과 숫자는 도메인 함수가 정하고, 여기서는 화면 모양으로 묶기만 한다.
 */
/** 그날의 마지막 기록. 예시 기록과 지운 기록은 뺀다 */
export function entryOn(entries: readonly Entry[], date: LocalDate): Entry | undefined {
  return countedEntries(entries)
    .filter((e) => e.localDate === date)
    .reduce<Entry | undefined>((late, e) => (!late || e.createdAt >= late.createdAt ? e : late), undefined);
}

/** 최근 며칠 줄의 길이 */
const WEEK_DAYS = 7;

/**
 * 오늘로 끝나는 7일. 기록한 날은 기분을 달고, 쉬는 날 판정(후미가 온 뒤 기록하지 않은 지난 날)은
 * 돌아보기 달력과 같은 도메인 규칙(dayCells)을 쓴다.
 */
export function lastSevenDays(data: ReportData, today: LocalDate): { date: LocalDate; mood: Mood | null; rested: boolean; sent: boolean }[] {
  const dates = Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i - (WEEK_DAYS - 1)));
  const cells = dayCells(dates, data, today);
  // 봉투를 보낸 날(sent)은 예시를 뺀 실제 기록만이다. 일주일 예시가 보이는 동안은 예시 날도 기분 칸(mood)으로 그린다
  const sentDates = new Set(cells.filter((cell) => cell.state === "recorded").map((cell) => cell.date));
  return withSampleDays(cells, data.entries).map((cell) => ({
    date: cell.date,
    mood: cell.state === "recorded" ? cell.mood : null,
    rested: cell.state === "rested",
    sent: sentDates.has(cell.date),
  }));
}

export type LinkDetail =
  | { kind: "gift"; date: LocalDate; rarity: Rarity }
  | { kind: "focus"; date: LocalDate; rarity: Rarity }
  | { kind: "entry"; date: LocalDate; rarity: Rarity; mood: Mood; note?: string; sampleDay?: number };

/** 고른 마디의 설명. 예시 마디면 예시를 만든 날(sampleOn) 기준으로 배치의 몇 번째 날인지 붙인다(한 줄과 답장 문구를 화면이 고른다) */
export function linkDetail(segment: Segment, entries: readonly Entry[], sampleOn?: LocalDate): LinkDetail {
  const base = { date: segment.earnedLocalDate, rarity: segment.rarity };
  if (segment.source === "gift") return { kind: "gift", ...base };
  if (segment.source === "focus_timer") return { kind: "focus", ...base };
  const entry = segment.refId ? activeEntriesById(entries).get(segment.refId) : undefined;
  if (!entry) return { kind: "gift", ...base };
  const sampleDay = sampleOn === undefined ? undefined : sampleDayIndex(entry, sampleOn);
  return { kind: "entry", ...base, mood: entry.mood, ...(entry.note ? { note: entry.note } : {}), ...(sampleDay === undefined ? {} : { sampleDay }) };
}

/** 그날 받은 마디 중 허리 끝에 가장 가까운 것. 그날로 갈 때 이 마디를 고른다 */
export function segmentOnDate(segments: readonly Segment[], date: LocalDate): Segment | undefined {
  return orderSegments(segments)
    .filter((s) => s.earnedLocalDate === date)
    .at(-1);
}
