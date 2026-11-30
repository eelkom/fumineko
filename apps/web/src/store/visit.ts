import { isActive, localDateToDate, toLocalDate, type LocalDate, type Segment } from "@fumineko/domain";

/** 이 기기에서 마지막으로 방문을 남긴 날을 적어 두는 기기 기억 키 */
export const VISIT_KEY = "visited-on";

const DAY_MS = 86_400_000;

/**
 * 첫 방문 뒤 지난 날수. 첫 방문은 처음 받은 선물 마디의 만든 날이고(저장소에 남아 기기 기억이 막혀도 같다), 선물이 없으면 오늘이 첫 날이다.
 * 날짜는 기기 로컬 날짜로 센다.
 */
export function daysSinceFirst(segments: readonly Segment[], today: LocalDate): number {
  const gifts = segments.filter((s) => isActive(s) && s.source === "gift" && !s.isSample).map((s) => toLocalDate(new Date(s.createdAt)));
  // YYYY-MM-DD라 문자열 정렬이 날짜 순서와 같다
  const first = gifts.sort()[0];
  if (!first) return 0;
  return Math.max(0, Math.round((localDateToDate(today).getTime() - localDateToDate(first).getTime()) / DAY_MS));
}
