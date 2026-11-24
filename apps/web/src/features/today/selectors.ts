import {
  addDays,
  computeStreak,
  isActive,
  lengthCm,
  milestoneProgress,
  orderSegments,
  type Entry,
  type LocalDate,
  type Mood,
  type Rarity,
  type Segment,
} from "@nobinobi/domain";
import type { PetLink } from "@/features/pet/Pet";

/**
 * 저장된 레코드에서 오늘 화면이 그릴 값을 만든다. 모두 순수 함수라 컴포넌트는 useMemo로 감싸 부른다.
 * 규칙과 숫자는 도메인 함수가 정하고, 여기서는 화면 모양으로 묶기만 한다.
 */
export const moodColor = (mood: Mood) => `var(--color-mood-${mood})`;

const entryMap = (entries: readonly Entry[]) => new Map(entries.filter(isActive).map((e) => [e.id, e]));

/** 그날의 마지막 기록. 예시 기록과 지운 기록은 뺀다 */
export function entryOn(entries: readonly Entry[], date: LocalDate): Entry | undefined {
  return entries
    .filter((e) => isActive(e) && !e.isSample && e.localDate === date)
    .reduce<Entry | undefined>((late, e) => (!late || e.createdAt >= late.createdAt ? e : late), undefined);
}

/** 허리에 놓일 마디. 기록 마디는 그날 기분 색, 집중 마디는 집중 색 천 조각을 단다 */
export function petLinks(segments: readonly Segment[], entries: readonly Entry[]): PetLink[] {
  const byId = entryMap(entries);
  return orderSegments(segments).map((s) => {
    const entry = s.refId ? byId.get(s.refId) : undefined;
    const ground = s.source === "focus_timer" ? "var(--color-focus)" : entry ? moodColor(entry.mood) : undefined;
    return { id: s.id, source: s.source, patternId: s.patternId, rarity: s.rarity, ...(ground ? { ground } : {}) };
  });
}

/** 목도리는 가장 최근 기록의 기분 색. 기록이 없으면 선물 색 */
export function scarfColor(segments: readonly Segment[], entries: readonly Entry[]): string {
  const byId = entryMap(entries);
  const last = orderSegments(segments)
    .reverse()
    .find((s) => s.source === "daily_entry" && s.refId && byId.has(s.refId));
  const entry = last?.refId ? byId.get(last.refId) : undefined;
  return entry ? moodColor(entry.mood) : "var(--color-gift)";
}

/** 오늘로 끝나는 7일. 기록한 날은 기분을 단다 */
export function lastSevenDays(entries: readonly Entry[], today: LocalDate): { date: LocalDate; mood: Mood | null }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, mood: entryOn(entries, date)?.mood ?? null };
  });
}

export function growthSummary(segments: readonly Segment[], entries: readonly Entry[], today: LocalDate) {
  const cm = lengthCm(segments);
  return { cm, streak: computeStreak(entries, today).current, goal: milestoneProgress(cm) };
}

export type LinkDetail =
  | { kind: "gift"; date: LocalDate; rarity: Rarity }
  | { kind: "focus"; date: LocalDate; rarity: Rarity }
  | { kind: "entry"; date: LocalDate; rarity: Rarity; mood: Mood; note?: string };

/** 고른 마디의 설명 */
export function linkDetail(segment: Segment, entries: readonly Entry[]): LinkDetail {
  const base = { date: segment.earnedLocalDate, rarity: segment.rarity };
  if (segment.source === "gift") return { kind: "gift", ...base };
  if (segment.source === "focus_timer") return { kind: "focus", ...base };
  const entry = segment.refId ? entryMap(entries).get(segment.refId) : undefined;
  if (!entry) return { kind: "gift", ...base };
  return { kind: "entry", ...base, mood: entry.mood, ...(entry.note ? { note: entry.note } : {}) };
}

/** 그날 받은 마디 중 허리 끝에 가장 가까운 것. 그날로 갈 때 이 마디를 고른다 */
export function segmentOnDate(segments: readonly Segment[], date: LocalDate): Segment | undefined {
  return orderSegments(segments)
    .filter((s) => s.earnedLocalDate === date)
    .at(-1);
}
