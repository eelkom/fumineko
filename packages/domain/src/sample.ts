import type { Mood } from "./constants";
import type { DomainDeps } from "./deps";
import { addDays, localDateToDate, type LocalDate } from "./localDate";
import { patternFor } from "./reward";
import type { Entry, Segment } from "./schema";

/**
 * 웹을 처음 여는 사람에게 보이는 일주일 예시의 배치. 오늘에서 며칠 전인지, 그날 기분, 한 줄이 있는지다.
 * 쉬는 날(4일 전)은 봉투가 없다. 힘들어는 넣지 않고 별로야는 하루다. 한 줄과 예시 답장 문구는 화면이 이 순서(0부터)로 번역 키를 찾는다.
 */
export const SAMPLE_WEEK: readonly { daysAgo: number; mood: Mood; note: boolean }[] = [
  { daysAgo: 7, mood: 4, note: true },
  { daysAgo: 6, mood: 3, note: false },
  { daysAgo: 5, mood: 5, note: false },
  { daysAgo: 3, mood: 2, note: false },
  { daysAgo: 2, mood: 3, note: false },
  { daysAgo: 1, mood: 4, note: true },
];

/**
 * 오늘 기준 일주일 예시 기록과 마디. 모두 isSample이고 저장하지 않는다. 한 줄 문구는 레코드에 넣지 않는다(화면이 언어마다 붙인다).
 * 만든 시각을 그날 자정으로 두어 허리에서 날짜 순으로 놓이고, 오늘 만드는 실제 마디보다 앞에 온다.
 */
export function createSampleWeek(deps: DomainDeps, today: LocalDate): { entries: Entry[]; segments: Segment[] } {
  const entries: Entry[] = [];
  const segments: Segment[] = [];
  for (const day of SAMPLE_WEEK) {
    const localDate = addDays(today, -day.daysAgo);
    const at = localDateToDate(localDate).toISOString();
    const meta = { createdAt: at, updatedAt: at, isSample: true };
    const entry: Entry = { id: deps.uuid(), ...meta, localDate, mood: day.mood };
    const { patternId, rarity } = patternFor(day.mood);
    entries.push(entry);
    segments.push({ id: deps.uuid(), ...meta, source: "daily_entry", patternId, rarity, earnedLocalDate: localDate, refId: entry.id });
  }
  return { entries, segments };
}

/** 예시 기록이 배치의 몇 번째 날인가(today는 예시를 만든 날). 예시가 아니거나 배치에 없는 날이면 undefined. 화면이 예시 한 줄과 답장 번역 키를 고를 때 쓴다 */
export function sampleDayIndex(entry: Entry, today: LocalDate): number | undefined {
  if (!entry.isSample) return undefined;
  const index = SAMPLE_WEEK.findIndex((d) => addDays(today, -d.daysAgo) === entry.localDate);
  return index < 0 ? undefined : index;
}
