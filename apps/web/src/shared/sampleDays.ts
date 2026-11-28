import { isActive, type DayCell, type Entry } from "@fumineko/domain";

/**
 * 요일 칸에 일주일 예시를 겹쳐 그린다. 예시 기록이 있는 날은 그 기분 칸이 되고, 예시 사이의 빈 날은 쉬는 날이 된다.
 * 실기록이 있는 칸과 오늘·앞날은 그대로 둔다. 칸 모양만 바꾸고 기록 일수 같은 숫자는 실기록으로 센다(부르는 쪽이 원래 칸으로 센다).
 */
export function withSampleDays(days: readonly DayCell[], entries: readonly Entry[]): DayCell[] {
  const samples = new Map(entries.filter((e) => isActive(e) && e.isSample).map((e) => [e.localDate, e.mood]));
  if (samples.size === 0) return [...days];
  const dates = [...samples.keys()].sort();
  const first = dates[0]!;
  const last = dates.at(-1)!;
  return days.map((cell): DayCell => {
    if (cell.state === "recorded" || cell.state === "today" || cell.state === "future") return cell;
    const mood = samples.get(cell.date);
    if (mood !== undefined) return { date: cell.date, state: "recorded", mood };
    return cell.date > first && cell.date < last ? { date: cell.date, state: "rested" } : cell;
  });
}
