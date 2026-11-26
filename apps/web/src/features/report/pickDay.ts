import type { DayCell, LocalDate } from "@fumineko/domain";

/** 달력에서 누를 수 있는 칸. 기록한 날과 쉬는 날만 그날을 다시 본다 */
export const isPickable = (cell: DayCell): boolean => cell.state === "recorded" || cell.state === "rested";

/** 보여 줄 날: 고른 날(누를 수 있는 칸일 때) → 오늘(누를 수 있을 때) → 이 달에서 가장 늦게 기록한 날 */
export function pickShownDay(days: readonly DayCell[], picked: LocalDate | null, today: LocalDate): DayCell | null {
  const pickable = (date: LocalDate | null) => days.find((d) => d.date === date && isPickable(d));
  return pickable(picked) ?? pickable(today) ?? days.filter((d) => d.state === "recorded").at(-1) ?? null;
}
