import { isLowMood } from "./constants";
import { canShowPaywall } from "./crisis";
import type { DomainDeps } from "./deps";
import type { LocalDate } from "./localDate";
import { latestEntryByDate } from "./note";
import { currentProfile, updateProfile } from "./profile";
import { isActive } from "./records";
import type { Entry, Profile, Segment } from "./schema";

/** 함께한 날: 봉투를 보낸 날 수. 쌓이기만 하고 쉰 날 때문에 줄지 않는다. 예시와 지운 기록은 세지 않는다 */
export const daysTogether = (entries: readonly Entry[]): number => latestEntryByDate(entries).size;

/** 처음 만난 날: 가장 이른 마디(처음 열어 받은 선물 마디 포함)의 날. 예시와 지운 마디는 빼고, 마디가 없으면 null */
export function firstMetOn(segments: readonly Segment[]): LocalDate | null {
  let first: LocalDate | null = null;
  for (const s of segments) if (isActive(s) && !s.isSample && (first === null || s.earnedLocalDate < first)) first = s.earnedLocalDate;
  return first;
}

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

/** 그날의 계절. 기기 로컬 날짜의 달로 고른다(3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울) */
export function seasonOf(date: LocalDate): Season {
  const month = Number(date.slice(5, 7));
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

/** 앱이 나오면 알려 달라고 신청했는가 */
export const appNoticeRequested = (profiles: readonly Profile[]): boolean => currentProfile(profiles)?.appNoticeOn !== undefined;

/** 앱 알림을 신청한다. 신청한 날이 남고, 이미 신청했으면 처음 날 그대로다 */
export function requestAppNotice(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.appNoticeOn !== undefined) return profile;
  return updateProfile(profile, { appNoticeOn: today }, deps);
}

/**
 * 앱 알림 신청 칸을 펼쳐도 되는가. 결제 안내와 같은 조건으로, 오늘 마지막 봉투가 힘들어나 별로야인 날과
 * 최근에 위기 신호가 보인 기기에서는 접는다. 예시와 지운 기록은 보지 않는다
 */
export function canAskAppNotice(entries: readonly Entry[], today: LocalDate): boolean {
  const todays = latestEntryByDate(entries).get(today);
  if (todays && isLowMood(todays.mood)) return false;
  return canShowPaywall(entries, today);
}
