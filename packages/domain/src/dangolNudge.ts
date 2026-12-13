import type { DomainDeps } from "./deps";
import type { LocalDate } from "./localDate";
import { updateProfile } from "./profile";
import type { Profile } from "./schema";

/*
 * 웹이 앱을 권하는 두 번의 한 번 안내. 첫 답장 뒤 단골 카드와 로그인 직후 앱 안내다. 둘 다 프로필에 남겨 기기와 로그인을 넘어 한 번만 온다
 */

/**
 * 첫 답장 시트를 닫았다. 단골 카드가 온 적이 없으면 오늘 온 것으로 남기고, 온 적이 있으면 그대로 둔다.
 * 카드는 처음 온 날에만 보이고 다시 오지 않는다
 */
export function markDangolNudgeShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.dangolNudgeOn !== undefined) return profile;
  return updateProfile(profile, { dangolNudgeOn: today }, deps);
}

/** 단골 카드를 닫거나 단골 혜택 보기를 눌렀다. 이미 닫았으면 그대로 둔다 */
export function closeDangolNudge(profile: Profile | undefined, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.dangolNudgeClosed === true) return profile;
  return updateProfile(profile, { dangolNudgeClosed: true }, deps);
}

/** 오늘 단골 카드가 보이는가. 처음 온 날이고 아직 닫지 않았을 때만이다 */
export const dangolNudgeVisible = (profile: Profile | undefined, today: LocalDate): boolean =>
  profile !== undefined && profile.dangolNudgeOn === today && profile.dangolNudgeClosed !== true;

/** 웹에서 로그인한 직후 앱 안내가 올 차례인가. 한 번 보였으면 다시 오지 않는다 */
export const appNoticeDue = (profile: Profile | undefined): boolean => profile?.appInviteOn === undefined;

/** 로그인 직후 앱 안내가 오늘 보였다. 이미 보인 적이 있으면 그대로 둔다 */
export function markAppNoticeShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.appInviteOn !== undefined) return profile;
  return updateProfile(profile, { appInviteOn: today }, deps);
}
