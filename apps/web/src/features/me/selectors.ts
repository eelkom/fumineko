import type { Entry } from "@fumineko/domain";
import { countedEntries } from "@/shared/entries";

/** 기록 목록. 지운 기록과 예시 기록을 빼고 최근 날짜부터, 같은 날이면 나중에 남긴 것부터 */
export function entriesNewestFirst(entries: readonly Entry[]): Entry[] {
  return countedEntries(entries).sort((a, b) => b.localDate.localeCompare(a.localDate) || b.createdAt.localeCompare(a.createdAt));
}
