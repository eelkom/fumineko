import { FIRST_NOTE, HARD_MOOD, NEW_MONTH_NOTE, NEW_MONTH_NOTE_SINCE, NOTE_POOLS, NOTE_RECENT_EXCLUDE, type Milestone, type Mood, type NoteId } from "./constants";
import type { LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry } from "./schema";

/** 기분이 그럭저럭 이하(1~3)인 날은 위로 쪽지만, 좋아와 최고야인 날은 함께 기뻐하는 쪽지도 받는다 */
/** 함께 기뻐하는 쪽지를 받는 가장 낮은 기분(좋아) */
const JOY_FROM = 4;
export const notePool = (mood: Mood): readonly NoteId[] => (mood < JOY_FROM ? NOTE_POOLS.comfort : [...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]);

/** 날짜 문자열의 해시. 같은 날이면 어느 기기에서나 같은 쪽지를 고르게 한다(난수와 확률을 쓰지 않는다) */
function dateHash(date: LocalDate): number {
  let h = 2166136261;
  for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** 날마다 그날 가장 늦은 기록. 기기를 합쳐 같은 날 기록이 둘이면 오늘 화면처럼 나중 기록을 쓴다. 예시와 지운 기록은 뺀다 */
export function latestEntryByDate(entries: readonly Entry[]): Map<LocalDate, Entry> {
  const byDate = new Map<LocalDate, Entry>();
  for (const e of entries) {
    if (!isActive(e) || e.isSample) continue;
    const cur = byDate.get(e.localDate);
    if (!cur || e.createdAt >= cur.createdAt) byDate.set(e.localDate, e);
  }
  return byDate;
}

/** 이 기록이 1년 뒤 같은 날 봉투로 돌아오는가. 힘들어 날 기록은 1년 뒤 받기를 켰을 때만 온다 */
export const comesBackInAYear = (entry: Entry): boolean => entry.mood !== HARD_MOOD || entry.yearLetter === true;

/**
 * 날마다 받은 쪽지. 쪽지는 저장하지 않고 기록에서 파생한다. 기록한 날을 날짜 순으로 보며
 * 그날 기분의 풀에서 최근에 받은 쪽지를 빼고 날짜 해시로 하나 고른다. 처음 기록한 날은 첫 편지 약속이고, 달이 바뀐 뒤 처음 기록한 날이 좋아·최고야면 새 달 쪽지다. 같은 날 기록을 고쳐도 그날 쪽지는 한 장이다.
 * 예시 기록과 지운 기록은 세지 않는다.
 */
/** 쪽지 고르기 선택. promise가 false면(1년 배달을 끈 사람) 첫날 약속을 하지 않는다 */
export type NoteOptions = { promise?: boolean };

export function noteHistory(entries: readonly Entry[], { promise = true }: NoteOptions = {}): Map<LocalDate, NoteId> {
  const byDate = latestEntryByDate(entries);
  const days = [...byDate.keys()].sort();
  const picked = new Map<LocalDate, NoteId>();
  const recent: NoteId[] = [];
  for (const [i, date] of days.entries()) {
    const entry = byDate.get(date)!;
    const pool = notePool(entry.mood);
    const fresh = pool.filter((id) => !recent.includes(id));
    const list = fresh.length ? fresh : pool;
    const id = list[dateHash(date) % list.length]!;
    // 처음 기록한 날은 1년 뒤 배달 약속이다. 그 기록이 1년 뒤 오지 않으면 지키지 못할 약속이라 보통 쪽지를 보인다.
    // 약속인 날도 고른 쪽지를 최근 목록에 넣어, 둘째 날부터의 쪽지는 약속이 있든 없든 같다
    const isPromiseDay = promise && i === 0 && comesBackInAYear(entry);
    // 달이 바뀐 뒤 처음 기록한 날은 새 달을 가볍게 여는 쪽지다. 기분 1~3인 날은 위로 쪽지만 받으므로(FR-NOTE-02 범위) 좋아와 최고야인 날에만 건넨다
    const isNewMonth = i > 0 && date >= NEW_MONTH_NOTE_SINCE && date.slice(0, 7) !== days[i - 1]!.slice(0, 7) && entry.mood >= JOY_FROM;
    picked.set(date, isPromiseDay ? FIRST_NOTE : isNewMonth ? NEW_MONTH_NOTE : id);
    recent.push(id);
    if (recent.length > NOTE_RECENT_EXCLUDE) recent.shift();
  }
  return picked;
}

/** 그날 받은 쪽지. 그날 기록이 없으면 null */
export const noteFor = (entries: readonly Entry[], date: LocalDate, options?: NoteOptions): NoteId | null => noteHistory(entries, options).get(date) ?? null;

/**
 * 받은 답장: 간직한 날의 답장을 최근 날부터 모두. 개수 제한 없이 언제나 다시 읽는다.
 * 답장은 저장하지 않고 기록에서 다시 고르므로, 오늘 화면과 같은 options(1년 배달 약속 여부)를 넘긴다
 */
export function keptReplies(entries: readonly Entry[], options?: NoteOptions): { date: LocalDate; noteId: NoteId }[] {
  const byDate = latestEntryByDate(entries);
  return [...noteHistory(entries, options)]
    .filter(([date]) => byDate.get(date)?.noteKept === true)
    .map(([date, noteId]) => ({ date, noteId }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** 그날이 처음 기록한 날인가(예시와 지운 기록 제외). 첫날 기록 지키기 안내가 이것을 본다 */
export function isFirstRecordDay(entries: readonly Entry[], date: LocalDate): boolean {
  const days = [...latestEntryByDate(entries).keys()];
  return days.length > 0 && days.every((d) => d >= date) && days.includes(date);
}

export const isBigMilestone = (m: Milestone): boolean => m.size === "big";
