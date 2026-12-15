import { isLowMood } from "./constants";
import type { LocalDate } from "./localDate";
import { latestEntryByDate } from "./note";
import { isActive } from "./records";
import type { Entry, Segment } from "./schema";

/** 함께한 날: 봉투를 보낸 날 수. 쌓이기만 하고 쉰 날 때문에 줄지 않는다. 예시와 지운 기록은 세지 않는다 */
export const daysTogether = (entries: readonly Entry[]): number => latestEntryByDate(entries).size;

/** 처음 만난 날: 가장 이른 마디(처음 열어 받은 선물 마디 포함)의 날. 예시와 지운 마디는 빼고, 마디가 없으면 null */
export function firstMetOn(segments: readonly Segment[]): LocalDate | null {
  let first: LocalDate | null = null;
  for (const s of segments) if (isActive(s) && !s.isSample && (first === null || s.earnedLocalDate < first)) first = s.earnedLocalDate;
  return first;
}

/**
 * 우표첩 아래 앱 소식 공지 한 줄을 보여도 되는가. 결제 안내와 같은 조건으로, 오늘 마지막 봉투가 힘들어나 별로야인 날에는
 * 접는다. 예시와 지운 기록은 보지 않는다
 */
export function canShowAppNews(entries: readonly Entry[], today: LocalDate): boolean {
  const todays = latestEntryByDate(entries).get(today);
  if (todays && isLowMood(todays.mood)) return false;
  return true;
}
