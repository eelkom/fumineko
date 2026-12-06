import { createTracker, type FirstTouch, type Sink, type Tracker } from "@fumineko/analytics";
import { chooseAnalytics, clearPostHogStorage, isAnalyticsAllowed } from "./consent";
import { hasGpcOptOut } from "./gpc";
import { firstTouch, type FirstTouchMemory } from "./firstTouch";
import { thisDevice } from "./thisDevice";
import type { Utm } from "./utm";
import { createPostHogSink, DEFAULT_POSTHOG_HOST, loadPostHog, type LoadPostHog, type PostHogSink } from "./posthogSink";

export { isAnalyticsChosen, subscribeAnalyticsChoice } from "./consent";
export { hasGpcOptOut } from "./gpc";

/** 개발 중 키가 없으면 콘솔에만 남긴다 */
const devConsole: Sink = ({ name, props }) => console.debug("[analytics]", name, props);

export interface AnalyticsEnv {
  /** PostHog 프로젝트 키. 없거나 개발 서버면 PostHog로 보내지 않는다 */
  posthogKey: string | undefined;
  posthogHost: string | undefined;
  isDev: boolean;
  isBrowser: () => boolean;
  load: LoadPostHog;
  /** 이 브라우저가 분석을 보내도 되는가. 기본은 GPC 신호만 본다(앱은 consent.ts의 판정 하나를 넘긴다) */
  isAllowed?: () => boolean;
  /** 처음 들어온 채널을 남기는 곳. 있으면 PostHog로 가는 모든 이벤트에 그 값을 붙인다 */
  firstTouch?: FirstTouchMemory;
}

/**
 * 보낼 곳을 고른다. 개발 서버에서는 콘솔(키가 있어도 실제 프로젝트에 섞지 않는다), 프로덕션 빌드의 브라우저에서 키가 있으면 PostHog,
 * 그 밖(키가 없는 빌드, 서버에서 그릴 때)에는 아무 데도 보내지 않는다. GPC 신호가 있거나 보내면 안 되는 브라우저면 어디로도 보내지 않는다.
 * PostHog로 보내는 곳은 한 번만 만든다(SDK를 한 번만 불러온다). 계정 잇기와 새 식별자도 PostHog에만 가고 같은 판정을 따른다.
 */
export function createAnalytics({ posthogKey, posthogHost, isDev, isBrowser, load, isAllowed = () => !hasGpcOptOut(), firstTouch }: AnalyticsEnv): Analytics {
  const onError = (error: unknown) => console.error("[analytics]", error);
  let posthog: PostHogSink | undefined;
  const posthogSink = (): PostHogSink | null => {
    if (!isBrowser() || isDev || !posthogKey) return null;
    posthog ??= createPostHogSink({
      key: posthogKey,
      host: posthogHost || DEFAULT_POSTHOG_HOST,
      load,
      onError,
      onDiscarded: clearPostHogStorage,
      commonProps: () => firstTouch?.load() ?? {},
    });
    return posthog;
  };
  const sink = (): Sink | null => {
    const useDevConsole = isBrowser() && isDev;
    return useDevConsole ? devConsole : posthogSink();
  };
  const tracker = createTracker({
    sink,
    isEnabled: isAllowed,
    onInvalid: (name) => {
      if (isDev) console.warn("[analytics] 표와 맞지 않아 버림:", name);
    },
    onError,
  });
  return {
    ...tracker,
    identify(distinctId) {
      if (isAllowed()) posthogSink()?.identify(distinctId);
    },
    reset() {
      if (isAllowed()) posthogSink()?.reset();
    },
    discardPending() {
      posthog?.discardPending();
    },
    rememberFirstTouch(utm, page) {
      firstTouch?.keep(utm, page);
    },
  };
}

export interface Analytics extends Tracker {
  /** 이 브라우저를 계정의 익명 분석 식별자에 잇는다(PostHog만). SDK를 아직 불러오지 않았으면 이때 불러온다 */
  identify(distinctId: string): void;
  /** 새 익명 기기 식별자로 바꾼다(PostHog만). SDK를 아직 불러오지 않았으면 이때 불러온다 */
  reset(): void;
  /** 모아 둔 일을 버리고, 불러온 SDK가 있으면 새 식별자로 바꾼다. 보내지도 새로 불러오지도 않는다 */
  discardPending(): void;
  /** 처음 연 페이지에서 정한 채널과 소재를 그 페이지와 함께 기기에 남긴다(이미 있으면 덮지 않는다). 분석을 끈 동안에도 남기고, 보낼 때만 판정을 따른다 */
  rememberFirstTouch(utm: Utm, page: FirstTouch["first_page"]): void;
}

/** 운영자 계정으로 로그인하면 로그인 입구가 부른다. ?internal=0으로 끈 브라우저는 그대로 둔다 */
export const markInternalDevice = (): void => thisDevice.markByAccount();

/**
 * 분석의 단일 입구. 이벤트와 속성은 `@fumineko/analytics`의 표가 정하고, 표와 맞지 않으면 버린다.
 * 화면과 스토어는 이 track만 부른다. 키는 빌드 때 들어간다(`.env.example`).
 */
export const analytics = createAnalytics({
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  isDev: process.env.NODE_ENV === "development",
  isBrowser: () => typeof window !== "undefined",
  load: loadPostHog,
  isAllowed: isAnalyticsAllowed,
  firstTouch,
});

/** 계정에서 만든 익명 분석 식별자. 공개 접두어를 붙인 SHA-256이라 계정 식별자 원본은 보내지 않고, 같은 계정이면 어느 기기에서나 같다 */
export async function accountAnalyticsId(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`fumineko:${userId}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * 로그인한 계정의 기기들을 한 사람으로 묶는다. 로그인 입구가 세션을 읽을 때마다 부르고, 같은 값이면 PostHog가 다시 잇지 않는다.
 * 로그인한 사람은 이때 SDK를 불러온다(첫 화면을 그린 뒤 세션을 읽으므로 첫 진입 JS에는 싣지 않는다)
 */
export function identifyAccount(userId: string): void {
  if (!isAnalyticsAllowed()) return;
  accountAnalyticsId(userId).then(analytics.identify, (error: unknown) => console.error("[analytics]", error));
}

/** 로그아웃하면 새 익명 기기 식별자로 바꾼다 */
export const resetAnalyticsIdentity = (): void => analytics.reset();

/** 설정의 이용 분석 끄기와 켜기. 끄면 모아 둔 일을 버리고 저장된 익명 식별자를 지운다 */
export function setAnalyticsOn(on: boolean): void {
  chooseAnalytics(on);
  if (on) return;
  analytics.discardPending();
  clearPostHogStorage();
}
