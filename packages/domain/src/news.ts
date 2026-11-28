import { isCrisisDay } from "./crisis";
import type { DomainDeps } from "./deps";
import { addDays, type LocalDate } from "./localDate";
import { currentProfile, updateProfile } from "./profile";
import type { Entry, Profile } from "./schema";

const ids = <P extends string>(prefix: P, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${String(i + 1).padStart(2, "0")}` as `${P}${string}`);

/** 후미의 소식: 골목, 계절, 후미의 하루, 친구 이야기 한 줄. 위로, 재촉, 질문이 아니다. 문구는 번역 키 news.items.<id> */
export const NEWS_IDS = ids("n", 32);
/** 위기 신호가 보인 날과 그다음 날에만 고르는, 곁에 있는 말 */
export const NEWS_CALM_IDS = ids("c", 5);
export type NewsId = (typeof NEWS_IDS)[number] | (typeof NEWS_CALM_IDS)[number];

/** 오늘이나 어제가 위기 신호가 보인 날인가 */
const nearCrisis = (entries: readonly Entry[], today: LocalDate) => isCrisisDay(entries, today) || isCrisisDay(entries, addDays(today, -1));

/** 날짜의 일련 번호(1970-01-01부터 며칠째). 기기 시간대와 상관없이 날짜 문자열로만 센다 */
const dayNumber = (date: LocalDate) => Math.round(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000);
/** 날마다 풀 안에서 이만큼 건너뛴다. 풀 크기(32, 5)와 서로소라 이어진 날에 같은 칸이 오지 않고 풀을 고루 돈다 */
const STRIDE = 13;

/** 그 풀에서 그날 고르는 칸. 이어진 날은 늘 다른 칸이다(같은 풀이면 STRIDE만큼 떨어진다) */
const pick = (pool: readonly NewsId[], date: LocalDate): NewsId => pool[(dayNumber(date) * STRIDE) % pool.length]!;

/**
 * 그날 우체통에 와 있는 소식 한 통. 봉투를 보냈는지와 상관없이 날짜로 고르고(같은 날은 어느 기기에서나 같다),
 * 위기 신호가 보인 날과 그다음 날은 곁에 있는 말 가운데서만 고른다. 소식을 읽어도 마디는 자라지 않는다
 */
export const newsFor = (entries: readonly Entry[], today: LocalDate): NewsId => pick(nearCrisis(entries, today) ? NEWS_CALM_IDS : NEWS_IDS, today);

/** 우체통에 오늘 소식 봉투가 와 있는가. 오늘 열었으면 없다. 열지 않은 날이 있어도 쌓이지 않고 오늘 한 통뿐이다 */
export const newsWaiting = (openedOn: LocalDate | null, today: LocalDate): boolean => openedOn !== today;

export const newsEnabled = (profiles: readonly Profile[]): boolean => !currentProfile(profiles)?.newsOff;

/** 후미의 소식을 켜거나 끈 프로필. 켜면 표시를 지워 기본값으로 돌린다 */
export function setNewsEnabled(profile: Profile | undefined, enabled: boolean, deps: Pick<DomainDeps, "now">): Profile {
  const next = updateProfile(profile, enabled ? {} : { newsOff: true }, deps);
  if (!enabled) return next;
  const { newsOff: _off, ...rest } = next;
  return rest;
}
