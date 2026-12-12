import { DAY_PART_START, FREE_FRIEND_DAYS, FRIEND_HOME_HOUR, FRIEND_IDS, GATHERING_EVERY } from "./constants";
import { daysBetween, type LocalDate } from "./localDate";

export type FriendId = (typeof FRIEND_IDS)[number];

/** 후미와 만난 지 N일. 처음 만난 날(firstMetOn)이 1일째이고 기록, 쉬기, 비운 날과 상관없이 하루에 하나씩 는다. 1 밑으로 내려가지 않는다 */
export function metDay(firstMet: LocalDate | null, today: LocalDate): number {
  if (firstMet === null) return 1;
  return Math.max(1, daysBetween(firstMet, today) + 1);
}

export const DAY_PARTS = ["morning", "day", "evening", "night"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** 기기 로컬 시각의 시(0~23)가 속한 시간대 */
export function dayPart(hour: number): DayPart {
  if (hour >= DAY_PART_START.night || hour < DAY_PART_START.morning) return "night";
  if (hour >= DAY_PART_START.evening) return "evening";
  if (hour >= DAY_PART_START.day) return "day";
  return "morning";
}

/** 친구가 마당에 와 있는 시각인가. 아침 6시에 오고 밤 9시가 되면 집에 간다 */
export const friendsInYard = (hour: number): boolean => hour >= DAY_PART_START.morning && hour < FRIEND_HOME_HOUR;

/** 무료 사용자에게 그날 처음 놀러 오는 친구. 정한 날이 아니면 없다 */
export const freeVisitor = (day: number): FriendId | null =>
  Object.hasOwn(FREE_FRIEND_DAYS, day) ? FREE_FRIEND_DAYS[day as keyof typeof FREE_FRIEND_DAYS] : null;

/** 단골 마당에 그날 오는 친구. 만난 지 N일로 차례가 정해져 같은 날은 어느 기기에서나 같고, 모이는 날에는 셋이 온다. 난수를 쓰지 않는다 */
export function regularVisitors(day: number): FriendId[] {
  if (day % GATHERING_EVERY === 0) return [...FRIEND_IDS];
  const turn = FRIEND_IDS[(day - 1) % FRIEND_IDS.length];
  return turn ? [turn] : [];
}

/** 지금 마당에 있는 친구. 친구가 집에 간 시각이면 없다 */
export function yardVisitors(input: { metDay: number; regular: boolean; hour: number }): FriendId[] {
  if (!friendsInYard(input.hour)) return [];
  if (input.regular) return regularVisitors(input.metDay);
  const visitor = freeVisitor(input.metDay);
  return visitor ? [visitor] : [];
}
