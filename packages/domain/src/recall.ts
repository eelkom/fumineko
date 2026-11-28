import { HARD_MOOD } from "./constants";
import { addDays, addMonths, type LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry } from "./schema";

export type RecallKind = "year" | "month" | "week";

/** 1년 전, 한 달 전, 일주일 전 순서로 본다. 그 달에 같은 날이 없으면 말일을 본다. */
export function recallDates(today: LocalDate): { kind: RecallKind; date: LocalDate }[] {
  return [
    { kind: "year", date: addMonths(today, -12) },
    { kind: "month", date: addMonths(today, -1) },
    { kind: "week", date: addDays(today, -7) },
  ];
}

/** 지난 오늘의 한 줄 하나. 예시 기록은 보지 않는다. 그날 가장 늦게 만든 기록에 한 줄이 있고 그날 기분이 힘들어가 아니면 고르고, 없으면 null. */
export function pickRecall(
  entries: readonly Entry[],
  today: LocalDate,
): { kind: RecallKind; date: LocalDate; entry: Entry } | null {
  for (const { kind, date } of recallDates(today)) {
    const entry = entries
      .filter((e) => isActive(e) && !e.isSample && e.localDate === date)
      .reduce<Entry | undefined>((late, e) => (!late || e.createdAt >= late.createdAt ? e : late), undefined);
    if (entry?.note && entry.mood !== HARD_MOOD) return { kind, date, entry };
  }
  return null;
}
