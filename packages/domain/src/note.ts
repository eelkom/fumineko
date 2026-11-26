import { NOTE_POOLS, NOTE_RECENT_EXCLUDE, type Milestone, type Mood, type NoteId } from "./constants";
import type { LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry } from "./schema";

/** 기분이 그럭저럭 이하(1~3)인 날은 위로 쪽지만, 좋아와 최고야인 날은 함께 기뻐하는 쪽지도 받는다 */
export const notePool = (mood: Mood): readonly NoteId[] => (mood <= 3 ? NOTE_POOLS.comfort : [...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]);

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

/**
 * 날마다 받은 쪽지. 쪽지는 저장하지 않고 기록에서 파생한다. 기록한 날을 날짜 순으로 보며
 * 그날 기분의 풀에서 최근에 받은 쪽지를 빼고 날짜 해시로 하나 고른다. 같은 날 기록을 고쳐도 그날 쪽지는 한 장이다.
 * 예시 기록과 지운 기록은 세지 않는다.
 */
export function noteHistory(entries: readonly Entry[]): Map<LocalDate, NoteId> {
  const byDate = latestEntryByDate(entries);
  const days = [...byDate.keys()].sort();
  const picked = new Map<LocalDate, NoteId>();
  const recent: NoteId[] = [];
  for (const date of days) {
    const pool = notePool(byDate.get(date)!.mood);
    const fresh = pool.filter((id) => !recent.includes(id));
    const list = fresh.length ? fresh : pool;
    const id = list[dateHash(date) % list.length]!;
    picked.set(date, id);
    recent.push(id);
    if (recent.length > NOTE_RECENT_EXCLUDE) recent.shift();
  }
  return picked;
}

/** 그날 받은 쪽지. 그날 기록이 없으면 null */
export const noteFor = (entries: readonly Entry[], date: LocalDate): NoteId | null => noteHistory(entries).get(date) ?? null;

export const isBigMilestone = (m: Milestone): boolean => m.size === "big";
