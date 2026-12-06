import { createTracker, type Sink, type Tracker } from "@fumineko/analytics";
import { recall, remember } from "@/platform/deviceMemory";
import { createInternalDevice, withoutInternalParam } from "./internalDevice";
import { createPostHogSink, DEFAULT_POSTHOG_HOST, loadPostHog, type LoadPostHog } from "./posthogSink";

/** 개발 중 키가 없으면 콘솔에만 남긴다 */
const devConsole: Sink = ({ name, props }) => console.debug("[analytics]", name, props);

/** 브라우저가 GPC(추적 거부) 신호를 보내는가 */
export const hasGpcOptOut = (nav: (Navigator & { globalPrivacyControl?: boolean }) | undefined = globalThis.navigator): boolean =>
  nav?.globalPrivacyControl === true;

export interface AnalyticsEnv {
  /** PostHog 프로젝트 키. 없거나 개발 서버면 PostHog로 보내지 않는다 */
  posthogKey: string | undefined;
  posthogHost: string | undefined;
  isDev: boolean;
  isBrowser: () => boolean;
  load: LoadPostHog;
  /** 운영자 본인의 기기라 분석에서 빼는가. 기본은 늘 거짓 */
  isInternal?: () => boolean;
}

/**
 * 보낼 곳을 고른다. 개발 서버에서는 콘솔(키가 있어도 실제 프로젝트에 섞지 않는다), 프로덕션 빌드의 브라우저에서 키가 있으면 PostHog,
 * 그 밖(키가 없는 빌드, 서버에서 그릴 때)에는 아무 데도 보내지 않는다. GPC 신호가 있거나 내 기기 표시가 있으면 어디로도 보내지 않는다.
 * PostHog로 보내는 곳은 한 번만 만든다(SDK를 한 번만 불러온다).
 */
export function createAnalytics({ posthogKey, posthogHost, isDev, isBrowser, load, isInternal = () => false }: AnalyticsEnv): Tracker {
  const onError = (error: unknown) => console.error("[analytics]", error);
  let posthog: Sink | undefined;
  const sink = (): Sink | null => {
    if (!isBrowser()) return null;
    if (isDev) return devConsole;
    if (!posthogKey) return null;
    posthog ??= createPostHogSink({ key: posthogKey, host: posthogHost || DEFAULT_POSTHOG_HOST, load, onError });
    return posthog;
  };
  return createTracker({
    sink,
    isEnabled: () => !hasGpcOptOut() && !isInternal(),
    onInvalid: (name) => {
      if (isDev) console.warn("[analytics] 표와 맞지 않아 버림:", name);
    },
    onError,
  });
}

/**
 * 이 브라우저의 내 기기 표시. 웹 앱을 새로 열며 이 모듈을 불러올 때 주소를 한 번 읽고(첫 이벤트보다 먼저),
 * 읽은 값은 주소에서 뗀다
 */
const internalDevice = createInternalDevice({ recall, remember });
if (typeof window !== "undefined") {
  internalDevice.applyParam(window.location.search);
  const cleaned = withoutInternalParam(window.location.href);
  if (cleaned) window.history.replaceState(window.history.state, "", cleaned);
}

/** 운영자 계정으로 로그인하면 로그인 입구가 부른다. ?internal=0으로 끈 브라우저는 그대로 둔다 */
export const markInternalDevice = (): void => internalDevice.markByAccount();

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
  isInternal: internalDevice.isInternal,
});
