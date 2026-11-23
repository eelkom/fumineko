import { addDays, type LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry } from "./schema";

export interface Streak {
  current: number;
  longest: number;
  lastActiveDate?: LocalDate;
}

/**
 * 기록한 날(중복 제거)이 이어진 일수. 오늘 아직 기록하지 않았어도 어제까지 이어졌으면 current를 지킨다.
 * 예시 기록과 지운 기록은 세지 않는다.
 */
export function computeStreak(entries: readonly Entry[], today: LocalDate): Streak {
  const days = new Set(entries.filter((e) => isActive(e) && !e.isSample).map((e) => e.localDate));
  const sorted = [...days].sort();
  const last = sorted.at(-1);
  if (last === undefined) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = addDays(sorted[i - 1] ?? "", 1) === sorted[i] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  let current = 0;
  if (last === today || last === addDays(today, -1)) {
    for (let d = last; days.has(d); d = addDays(d, -1)) current++;
  }
  return { current, longest, lastActiveDate: last };
}
