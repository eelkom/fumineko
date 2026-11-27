import { addMonths, type LocalDate } from "./localDate";
import { comesBackInAYear, latestEntryByDate } from "./note";
import type { Entry } from "./schema";

/**
 * 오늘 봉투로 돌아오는 1년 전 편지. 기록한 날의 12개월 뒤(그 달에 같은 날이 없으면 말일)가 오늘인 기록이고,
 * 그날 가장 늦은 기록을 본다. 예시와 지운 기록, 1년 뒤 받기를 켜지 않은 힘들어 날 기록은 오지 않는다. 없으면 null.
 * 2월 29일과 28일 기록이 같은 날 돌아오면 늦은 날 것 하나만 온다.
 */
export function yearLetterFor(entries: readonly Entry[], today: LocalDate): { date: LocalDate; entry: Entry } | null {
  let found: { date: LocalDate; entry: Entry } | null = null;
  for (const [date, entry] of latestEntryByDate(entries)) {
    if (addMonths(date, 12) !== today || !comesBackInAYear(entry)) continue;
    if (!found || date > found.date) found = { date, entry };
  }
  return found;
}
