import { computeStreak, isActive, milestonesCrossed, SEGMENT_CM, type Entry, type LocalDate, type RecordMeta, type Segment } from "@nobinobi/domain";
import type { EventMap } from "./events";

/** 분석에서 세는 기록과 마디: 지운 것과 예시는 뺀다 */
function counted<T extends RecordMeta & { isSample?: boolean | undefined }>(records: readonly T[]): T[] {
  return records.filter((r) => isActive(r) && !r.isSample);
}

/** 기록을 남긴 뒤의 entry_created 속성. 새 기록이 예시면 남기지 않는다(null) */
export function entryCreatedProps(entries: readonly Entry[], entry: Entry, today: LocalDate): EventMap["entry_created"] | null {
  if (entry.isSample) return null;
  const real = counted(entries);
  return {
    recorded_days: new Set(real.map((e) => e.localDate)).size,
    streak: computeStreak(real, today).current,
    has_note: Boolean(entry.note?.trim()),
  };
}

/** 마디가 늘며 넘은 목표마다 milestone_reached 속성. 예시 마디는 길이에 넣지 않는다 */
export function milestonesReachedProps(before: readonly Segment[], after: readonly Segment[]): EventMap["milestone_reached"][] {
  const cm = (segments: readonly Segment[]) => counted(segments).length * SEGMENT_CM;
  return milestonesCrossed(cm(before), cm(after)).map((m) => ({ milestone: m.id }));
}
