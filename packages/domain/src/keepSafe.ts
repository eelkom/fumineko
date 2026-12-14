import { isLowMood } from "./constants";
import type { DomainDeps } from "./deps";
import { addDays, type LocalDate } from "./localDate";
import { latestEntryByDate } from "./note";
import { currentProfile, updateProfile } from "./profile";
import { isActive } from "./records";
import type { Entry, Profile } from "./schema";

/** 로그인 권유가 보인 뒤 다시 오지 않는 날 수 */
export const LOGIN_PROMPT_INTERVAL_DAYS = 7;
/** 로그인 권유가 보이는 날의 최대 수 */
export const LOGIN_PROMPT_MAX = 3;

/** 오늘 펼친 쪽지 아래에 오는 기록 지키기 안내. 하루에 하나만 온다 */
export type KeepSafeNotice = "moveOut" | "login" | "homeScreen" | null;

/** 기록 지키기 안내가 쉬는 까닭. 힘들어나 별로야를 고른 날 */
export type KeepSafeQuiet = "hard_mood";

type NoticeInput = {
  entries: readonly Entry[];
  profiles: readonly Profile[];
  today: LocalDate;
  canLogin: boolean;
  signedIn: boolean;
  canHomeScreen: boolean;
  /** 저장소가 바깥 브라우저와 따로인 앱 안 브라우저인가 */
  inApp?: boolean;
  /** 이 앱 안 브라우저에서 Google 로그인이 되는가(iPhone). 되면 첫날 로그인 권유가 옮기기 안내를 대신한다 */
  inAppLogin?: boolean;
};

/** today가 몇 번째 기록한 날인가(1부터). 오늘 기록하지 않았으면 null. 예시와 지운 기록은 세지 않는다 */
export function recordDayNumber(entries: readonly Entry[], today: LocalDate): number | null {
  const days = new Set(entries.filter((e) => isActive(e) && !e.isSample && e.localDate <= today).map((e) => e.localDate));
  return days.has(today) ? days.size : null;
}

/** 오늘 안내가 쉬는가. 기분은 오늘 마지막 기록으로 본다 */
function quietReason(entries: readonly Entry[], today: LocalDate): KeepSafeQuiet | null {
  const mood = latestEntryByDate(entries).get(today)?.mood;
  return mood !== undefined && isLowMood(mood) ? "hard_mood" : null;
}

function loginPromptDue(profile: Profile | undefined, today: LocalDate): boolean {
  if (profile?.loginPromptClosedOn === today) return false;
  const last = profile?.loginPromptOn;
  if (last === today) return true;
  if ((profile?.loginPromptCount ?? 0) >= LOGIN_PROMPT_MAX) return false;
  return last === undefined || today >= addDays(last, LOGIN_PROMPT_INTERVAL_DAYS);
}

/** 한 번만 오는 안내가 오늘 올 수 있는가. 보인 적이 없거나 오늘 보였으면(그날은 내내 보인다) 참이다 */
const onceOpen = (shownOn: LocalDate | undefined, today: LocalDate): boolean => shownOn === undefined || shownOn === today;

/** 쉬는 날을 따지지 않은 안내 */
function plainNotice(input: NoticeInput, day: number): KeepSafeNotice {
  const { profiles, today, canLogin, signedIn, canHomeScreen, inApp = false, inAppLogin = false } = input;
  const profile = currentProfile(profiles);
  if (!signedIn) {
    const moveOut = inApp && onceOpen(profile?.moveOutHintOn, today);
    if (moveOut && !inAppLogin) return "moveOut";
    if (canLogin && loginPromptDue(profile, today)) return "login";
    // 권유를 닫은 날은 그날의 안내를 쓴 것이라 다른 안내도 오지 않는다
    if (profile?.loginPromptOn === today) return null;
    if (moveOut) return "moveOut";
  }
  if (!canHomeScreen || day < 2) return null;
  return onceOpen(profile?.homeScreenHintOn, today) ? "homeScreen" : null;
}

/**
 * 오늘 기록 지키기 안내로 무엇을 보이나. 기록한 날에만 오고, 앞의 것이 오는 날은 뒤의 것이 다음 기록한 날로 밀린다.
 * - 쉬는 날: 힘들어나 별로야를 고른 날에는 아무것도 오지 않는다. 그날은 권유 횟수와 간격을 쓰지 않는다.
 *   다만 그날 이미 보인 로그인 권유는 뒤에 기분을 고쳐도 거두지 않는다(닫으면 그날 다시 오지 않는 것은 같다).
 * - 바깥 브라우저로 옮기기: 앱 안 브라우저에서 로그인하지 않은 사람에게 한 번. 그 창에서 Google 로그인이 되지 않으면(inAppLogin이 거짓)
 *   로그인 권유보다 먼저 오고, 되면 로그인 권유가 오지 않는 첫 기록한 날에 온다. 보인 날은 그날 내내 보인다.
 * - 로그인 권유: 로그인하지 않았고 로그인을 쓸 수 있을 때. 처음 기록한 날 오고, 보인 날로부터 정한 간격이 지난 뒤 기록한 날 다시 온다.
 *   보인 날이 정한 수에 닿으면 더 오지 않는다. 닫은 날에는 그날 권유도 다른 안내도 다시 오지 않는다.
 * - 홈 화면 안내: 로그인 여부와 상관없이 한 번. 두 번째 기록한 날부터, 다른 안내가 오지 않는 첫 기록한 날에 온다. 보인 날은 그날 내내 보인다.
 *   홈 화면에서 연 앱이나 홈 화면이 없는 기기(canHomeScreen이 거짓)에는 오지 않는다.
 */
export function keepSafeNotice(input: NoticeInput): KeepSafeNotice {
  const day = recordDayNumber(input.entries, input.today);
  if (day === null) return null;
  const notice = plainNotice(input, day);
  if (quietReason(input.entries, input.today) === null) return notice;
  return notice === "login" && currentProfile(input.profiles)?.loginPromptOn === input.today ? notice : null;
}

/** 쉬는 날이 아니었으면 오늘 로그인 권유가 왔을 때, 쉰 까닭. 그 밖에는 null이다(분석에 건너뛴 권유로 남긴다) */
export function loginPromptSkipped(input: NoticeInput): KeepSafeQuiet | null {
  const day = recordDayNumber(input.entries, input.today);
  if (day === null) return null;
  // 그날 이미 권유가 보였으면(그 뒤 기분을 고쳤어도) 건너뛴 권유가 아니다
  if (currentProfile(input.profiles)?.loginPromptOn === input.today) return null;
  const quiet = quietReason(input.entries, input.today);
  return quiet !== null && plainNotice(input, day) === "login" ? quiet : null;
}

/** 오늘 안내가 쉬는 날인가. 막혀 돌아온 앱 안 브라우저 안내처럼 기록 지키기 안내 밖에서도 같은 날을 쉰다 */
export const keepSafeQuiet = (entries: readonly Entry[], today: LocalDate): KeepSafeQuiet | null => quietReason(entries, today);

/** 오늘 로그인 권유가 몇 번째인가(1부터). 오늘 이미 보였으면 그 회차, 아니면 이번에 보일 회차다 */
export function loginPromptAttempt(profile: Profile | undefined, today: LocalDate): number {
  const count = profile?.loginPromptCount ?? 0;
  return profile?.loginPromptOn === today ? Math.max(count, 1) : count + 1;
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

/** 옮기기 안내가 오늘 보였다. 다시 오지 않는다 */
export function markMoveOutHintShown(profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile {
  if (profile?.moveOutHintOn !== undefined) return profile;
  return updateProfile(profile, { moveOutHintOn: today }, deps);
}

/** 로그인 권유를 닫았다. 그날은 다시 보이지 않는다 */
export const closeLoginPrompt = (profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile =>
  updateProfile(profile, { loginPromptClosedOn: today }, deps);

/**
 * 첫 봉투 전 오늘 화면에 "전에 쓰던 기록이 있어요"를 보이는가. 로그인을 먼저 받지 않으므로 다시 깐 사람이 기록을 불러올 길이다.
 * 로그인했는지 알고(authKnown), 로그인할 수 있고, 로그인하지 않았고, 보낸 봉투가 없을 때(예시와 지운 기록은 세지 않는다)만 보인다.
 */
export function returningLoginOffered(input: { entries: readonly Entry[]; canLogin: boolean; signedIn: boolean; authKnown: boolean }): boolean {
  if (!input.authKnown || !input.canLogin || input.signedIn) return false;
  return !input.entries.some((e) => isActive(e) && !e.isSample);
}
