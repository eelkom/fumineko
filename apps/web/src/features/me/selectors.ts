import { countedEntries, keptReplies, type Entry, type LocalDate } from "@fumineko/domain";

/** 기록 목록. 지운 기록과 예시 기록을 빼고 최근 날짜부터, 같은 날이면 나중에 남긴 것부터 */
export function entriesNewestFirst(entries: readonly Entry[]): Entry[] {
  return countedEntries(entries).sort((a, b) => b.localDate.localeCompare(a.localDate) || b.createdAt.localeCompare(a.createdAt));
}

/** 받은 답장 목록과 그 줄의 장 수가 함께 쓰는 규칙. 1년 배달이 화면에 없으므로 오늘 화면처럼 첫날 쪽지도 약속이 아닌 쪽지로 고른다 */
export const repliesOnScreen = (entries: readonly Entry[]) => keptReplies(entries, { promise: false });

/** 최근 것부터 놓인 기록을 달(YYYY-MM)마다 묶는다. 달 순서와 달 안 순서는 그대로다 */
export function groupByMonth<T extends { localDate: LocalDate }>(items: readonly T[]): { month: string; items: T[] }[] {
  const groups: { month: string; items: T[] }[] = [];
  for (const item of items) {
    const month = item.localDate.slice(0, 7);
    const last = groups.at(-1);
    if (last?.month === month) last.items.push(item);
    else groups.push({ month, items: [item] });
  }
  return groups;
}
