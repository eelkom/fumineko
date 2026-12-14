import {
  DAY_PART_START,
  FREE_FRIEND_DAYS,
  FRIEND_HOME_HOUR,
  FRIEND_IDS,
  GATHERING_EVERY,
  HEART_CELLS_PER_DAY,
  HEART_CELLS_PER_LEVEL,
  HEART_FADE_RULES,
  HEART_FADED_MAX,
  HEART_POINTS,
  HEART_POINTS_PER_CELL,
  LEAVES_MAX,
  SULKY_ABSENT_DAYS,
  UNREAD_LETTERS_MAX,
  type YardAction,
} from "./constants";
import { addDays, daysBetween, toLocalDate, type LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry, YardLogItem, YardState } from "./schema";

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

/** 처음 마당을 열기 전의 상태 */
export const emptyYard = (): YardState => ({ cells: 0, level: 0, faded: 0, leaves: 0, unreadLetters: 0 });

/** 오늘 후미네 기록 가운데 기기 로컬 날짜로 오늘 적힌 것. 자정을 넘겨 화면을 열어 둔 채여도 어제 일이 섞이지 않는다 */
export const todayLog = (state: YardState, today: LocalDate): YardLogItem[] =>
  (state.log ?? []).filter((item) => toLocalDate(new Date(item.at)) === today);

/** 마지막으로 연 날 다음 날부터 오늘 전날까지, 앱을 열지 않은 날 수 */
const absentDays = (lastOpenedOn: LocalDate, today: LocalDate): number => Math.max(0, daysBetween(lastOpenedOn, today) - 1);

/** 지금 단계에서 물든 칸 수 */
const filledInLevel = (s: YardState): number => s.cells - s.level * HEART_CELLS_PER_LEVEL;

/**
 * 앱을 연 날의 마당. 마당 탭이 아니라 앱을 열 때마다, 그날 다른 마당 일(yardAction, recordEnvelope)보다 먼저 부른다.
 * 마당 탭을 열 때만 부르면 앱을 날마다 열어도 비운 날로 센다.
 * 비운 날이 있으면 찬 칸이 흐려지고, 후미가 시무룩해지고, 낙엽과 편지가 쌓인다.
 * 오늘은 쉬기는 앱을 열어야 누를 수 있으므로 쉰 날은 비운 날이 아니다. 단계는 내려가지 않고 흐려진 칸은 두 칸을 넘지 않는다.
 * 날이 바뀌면 지난날의 오늘 후미네 기록을 비운다. 같은 날 다시 열거나 기기 시계가 마지막으로 연 날보다 앞서 있으면 그대로 둔다
 */
export function openYard(state: YardState | undefined, today: LocalDate): YardState {
  const s = state ?? emptyYard();
  if (s.lastOpenedOn === undefined) return { ...s, lastOpenedOn: today };
  if (today <= s.lastOpenedOn) return s;
  const absent = absentDays(s.lastOpenedOn, today);
  const fade = HEART_FADE_RULES.find((r) => absent >= r.absentDays)?.cells ?? 0;
  const fading = Math.max(0, Math.min(fade, HEART_FADED_MAX - s.faded, filledInLevel(s)));
  const sulky = absent >= SULKY_ABSENT_DAYS || s.sulky ? { sulky: true as const } : {};
  // 지난날의 오늘 후미네 기록은 비운다
  const { sulky: _old, log: _log, ...rest } = s;
  const log = todayLog(s, today);
  return {
    ...rest,
    ...(log.length > 0 ? { log } : {}),
    ...sulky,
    lastOpenedOn: today,
    cells: s.cells - fading,
    faded: s.faded + fading,
    leaves: Math.min(LEAVES_MAX, s.leaves + absent),
    unreadLetters: Math.min(UNREAD_LETTERS_MAX, s.unreadLetters + absent),
  };
}

/** 칸 하나를 물들인다. 흐려진 칸이 있으면 그 칸을 먼저 물들이고, 지금 단계의 칸이 다 차면 단계가 오른다 */
function fillCell(s: YardState): YardState {
  const cells = s.cells + 1;
  const faded = Math.max(0, s.faded - 1);
  return { ...s, cells, faded, level: Math.max(s.level, Math.floor(cells / HEART_CELLS_PER_LEVEL)) };
}

const pointsOf = (done: readonly YardAction[]): number => done.reduce((sum, a) => sum + HEART_POINTS[a], 0);
const cellsOf = (points: number): number => Math.min(HEART_CELLS_PER_DAY, Math.floor(points / HEART_POINTS_PER_CELL));

/** 밤의 날짜. 자정을 넘긴 밤(아침 전)은 전날 밤이다 */
const nightOf = (today: LocalDate, hour: number): LocalDate => (hour < DAY_PART_START.morning ? addDays(today, -1) : today);

/**
 * 마당에서 한 일. 같은 일은 하루에 한 번만 점수가 되고, 그날 점수가 한 칸 점수에 닿으면 한 칸이 찬다(하루 한 칸까지).
 * 돌아와 처음 쓰다듬으면 하루 한도와 별개로 흐려진 칸 하나가 물들고 시무룩이 풀린다.
 * 낙엽이 없으면 쓸기는 아무 일도 아니다. 불 끄기는 밤에만 하므로 그 시각(hour)이 있어야 하고, 없거나 밤이 아니면 아무 일도 아니다.
 */
export function yardAction(state: YardState | undefined, action: YardAction, today: LocalDate, hour?: number): YardState {
  let s = state ?? emptyYard();
  if (action === "sweep" && s.leaves === 0) return s;
  if (action === "lightsOff" && (hour === undefined || dayPart(hour) !== "night")) return s;

  if (action === "pet" && s.sulky) {
    const { sulky: _sulky, ...rest } = s;
    s = rest.faded > 0 ? fillCell(rest) : rest;
  }
  if (action === "sweep") s = { ...s, leaves: 0 };
  if (action === "lightsOff" && hour !== undefined) s = { ...s, lightsOffOn: nightOf(today, hour) };

  const before = s.dayOn === today ? (s.dayDone ?? []) : [];
  if (before.includes(action)) return { ...s, dayOn: today, dayDone: before };
  const after = [...before, action];
  const earned = cellsOf(pointsOf(after)) - cellsOf(pointsOf(before));
  for (let i = 0; i < earned; i++) s = fillCell(s);
  return { ...s, dayOn: today, dayDone: after };
}

/** 오늘 보낸 봉투로 마음 점수를 센다. 예시 기록, 지운 기록, 다른 날 기록으로는 오르지 않는다 */
export function recordEnvelope(state: YardState | undefined, entry: Entry, today: LocalDate): YardState {
  if (entry.isSample || !isActive(entry) || entry.localDate !== today) return state ?? emptyYard();
  return yardAction(state, "envelope", today);
}

/** 우체통에서 편지를 읽었다 */
export const readLetters = (state: YardState): YardState => ({ ...state, unreadLetters: 0 });

/** 지금 후미네 집 불이 꺼져 있는가. 끈 그 밤 동안만 꺼져 있고 아침이 오면 저절로 켜진다 */
export const lightsAreOff = (state: YardState, today: LocalDate, hour: number): boolean =>
  dayPart(hour) === "night" && state.lightsOffOn === nightOf(today, hour);

export interface HeartView {
  level: number;
  /** 지금 단계에서 물든 칸 */
  filled: number;
  /** 흐려진 칸 */
  faded: number;
  /** 빈 칸 */
  empty: number;
}

/** 후미 마음 줄에 그릴 지금 단계의 칸 */
export function heartView(state: YardState): HeartView {
  // 다른 판의 앱이 쓴 값이 한도를 넘어도 줄이 깨지지 않게 칸 수 안으로 맞춘다
  const filled = Math.min(HEART_CELLS_PER_LEVEL, Math.max(0, filledInLevel(state)));
  const faded = Math.min(HEART_FADED_MAX, state.faded, HEART_CELLS_PER_LEVEL - filled);
  return { level: state.level, filled, faded, empty: HEART_CELLS_PER_LEVEL - filled - faded };
}
