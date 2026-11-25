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
import { activeEntriesById } from "@/features/pet/links";

/**
 * 저장된 레코드에서 오늘 화면이 그릴 값을 만든다. 모두 순수 함수라 컴포넌트는 useMemo로 감싸 부른다.
 * 규칙과 숫자는 도메인 함수가 정하고, 여기서는 화면 모양으로 묶기만 한다.
 */
/** 그날의 마지막 기록. 예시 기록과 지운 기록은 뺀다 */
export function entryOn(entries: readonly Entry[], date: LocalDate): Entry | undefined {
  return entries
    .filter((e) => isActive(e) && !e.isSample && e.localDate === date)
    .reduce<Entry | undefined>((late, e) => (!late || e.createdAt >= late.createdAt ? e : late), undefined);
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
  const entry = segment.refId ? activeEntriesById(entries).get(segment.refId) : undefined;
  if (!entry) return { kind: "gift", ...base };
  return { kind: "entry", ...base, mood: entry.mood, ...(entry.note ? { note: entry.note } : {}) };
}

/** 그날 받은 마디 중 허리 끝에 가장 가까운 것. 그날로 갈 때 이 마디를 고른다 */
export function segmentOnDate(segments: readonly Segment[], date: LocalDate): Segment | undefined {
  return orderSegments(segments)
    .filter((s) => s.earnedLocalDate === date)
    .at(-1);
}
