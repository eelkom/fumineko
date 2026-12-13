import { FREE_FRIEND_DAYS } from "./constants";
import type { DomainDeps } from "./deps";
import type { LocalDate } from "./localDate";
import { updateProfile } from "./profile";
import type { Profile } from "./schema";

/** 처음 친구가 마당에 오는 만난 지 N일째 */
const FIRST_FRIEND_DAY = Math.min(...Object.keys(FREE_FRIEND_DAYS).map(Number));

/**
 * 후미 탭에서 단골을 한 번 권할 차례인가. 처음 친구가 온 날의 다음 날에 후미 탭을 열었을 때다.
 * 문구가 "어제 소바가 처음 놀러 왔었죠"라 그날을 넘기면 오지 않는다. 한 번 보였으면 다시 권하지 않는다. 힘든 날에도 숨기지 않는다
 */
export const friendOfferDue = (profile: Profile | undefined, metDay: number): boolean => metDay === FIRST_FRIEND_DAY + 1 && profile?.friendOfferOn === undefined;

/** 친구 다음 날의 권유가 오늘 보였다. 이미 보인 적이 있으면 그대로 둔다 */
export function markFriendOfferShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.friendOfferOn !== undefined) return profile;
  return updateProfile(profile, { friendOfferOn: today }, deps);
}

/** 체험이 끝나기 이 시간 전에 알린다 */
const TRIAL_REMINDER_BEFORE_MS = 2 * 24 * 60 * 60 * 1000;

/** 체험이 끝나기 이틀 전 알림을 울릴 시각. 그 시각이 지금이거나 이미 지났으면 알리지 않는다(null) */
export function trialReminderAt(expiresAt: Date, now: Date): Date | null {
  const at = new Date(expiresAt.getTime() - TRIAL_REMINDER_BEFORE_MS);
  return at.getTime() > now.getTime() ? at : null;
}
