import type { DomainDeps } from "./deps";
import { addDays, type LocalDate } from "./localDate";
import { currentProfile, updateProfile } from "./profile";
import { isActive } from "./records";
import type { Entry, Profile } from "./schema";

/** 로그인 권유가 보인 뒤 다시 오지 않는 날 수 */
export const LOGIN_PROMPT_INTERVAL_DAYS = 7;
/** 로그인 권유가 보이는 날의 최대 수 */
export const LOGIN_PROMPT_MAX = 3;

/** 오늘 펼친 쪽지 아래에 오는 기록 지키기 안내. 하루에 하나만 온다 */
export type KeepSafeNotice = "moveOut" | "login" | "homeScreen" | null;

/** today가 몇 번째 기록한 날인가(1부터). 오늘 기록하지 않았으면 null. 예시와 지운 기록은 세지 않는다 */
function recordDayNumber(entries: readonly Entry[], today: LocalDate): number | null {
  const days = new Set(entries.filter((e) => isActive(e) && !e.isSample && e.localDate <= today).map((e) => e.localDate));
  return days.has(today) ? days.size : null;
}

function loginPromptDue(profile: Profile | undefined, today: LocalDate): boolean {
  if (profile?.loginPromptClosedOn === today) return false;
  const last = profile?.loginPromptOn;
  if (last === today) return true;
  if ((profile?.loginPromptCount ?? 0) >= LOGIN_PROMPT_MAX) return false;
  return last === undefined || today >= addDays(last, LOGIN_PROMPT_INTERVAL_DAYS);
}

/**
 * 오늘 기록 지키기 안내로 무엇을 보이나. 기록한 날에만 온다.
 * - 바깥 브라우저로 옮기기: 앱 안 브라우저(inApp)에서 처음 기록한 날 다른 안내보다 먼저 온다. 그날은 내내 보이고, 로그인 권유는 다음 기록한 날로 미뤄진다.
 * - 로그인 권유: 로그인하지 않았고 로그인을 쓸 수 있을 때. 처음 기록한 날 오고, 보인 날로부터 정한 간격이 지난 뒤 기록한 날 다시 온다.
 *   보인 날이 정한 수에 닿으면 더 오지 않는다. 닫은 날에는 그날 다시 보이지 않는다.
 * - 홈 화면 안내: 로그인하지 않은 사람에게 한 번. 로그인 권유가 오지 않는 기록한 날 가운데 첫날에 온다
 *   (로그인을 쓸 수 있으면 두 번째 기록한 날부터, 없으면 처음 기록한 날부터). 보인 날은 그날 내내 보인다.
 *   홈 화면에서 연 앱이나 홈 화면이 없는 기기(canHomeScreen이 거짓)에는 오지 않는다.
 */
export function keepSafeNotice({ entries, profiles, today, canLogin, signedIn, canHomeScreen, inApp = false }: {
  entries: readonly Entry[];
  profiles: readonly Profile[];
  today: LocalDate;
  canLogin: boolean;
  signedIn: boolean;
  canHomeScreen: boolean;
  inApp?: boolean;
}): KeepSafeNotice {
  const day = recordDayNumber(entries, today);
  if (day === null || signedIn) return null;
  if (inApp && day === 1) return "moveOut";
  const profile = currentProfile(profiles);
  if (canLogin && loginPromptDue(profile, today)) return "login";
  if (!canHomeScreen) return null;
  const hint = profile?.homeScreenHintOn;
  if (hint !== undefined) return hint === today ? "homeScreen" : null;
  return day >= (canLogin ? 2 : 1) ? "homeScreen" : null;
}

/** 로그인 권유가 오늘 보였다. 같은 날 여러 번 보여도 한 번으로 센다 */
export function markLoginPromptShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.loginPromptOn === today) return profile;
  return updateProfile(profile, { loginPromptOn: today, loginPromptCount: (profile?.loginPromptCount ?? 0) + 1 }, deps);
}

/** 홈 화면 안내가 오늘 보였다. 다시 오지 않는다 */
export function markHomeScreenHintShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.homeScreenHintOn !== undefined) return profile;
  return updateProfile(profile, { homeScreenHintOn: today }, deps);
}

/** 로그인 권유를 닫았다. 그날은 다시 보이지 않는다 */
export const closeLoginPrompt = (profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile =>
  updateProfile(profile, { loginPromptClosedOn: today }, deps);
