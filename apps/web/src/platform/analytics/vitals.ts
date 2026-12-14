import { EVENTS, NAVIGATION_TYPES, type EventMap } from "@fumineko/analytics";
import type { AppScreen } from "@/shared/lib/appPaths";

/** web-vitals가 넘기는 값 가운데 쓰는 것만. id, 주소, 성능 항목은 보내지 않는다 */
export interface VitalMetric {
  name: string;
  value: number;
  rating: string;
  navigationType: string;
  /** 지표가 속한 탐색의 시작 주소. 화면 이름을 고르는 데만 쓴다 */
  navigationURL?: string;
}

type VitalProps = EventMap["web_vital"];

/** 웹 앱 화면 주소와 이벤트의 화면 이름. 화면을 더하면 여기와 이벤트 표에 함께 더한다. 후미 탭에서 여는 화면은 후미 탭(me)으로 센다 */
const SCREENS: Record<AppScreen, VitalProps["screen"]> = {
  "/app": "today",
  "/app/report": "report",
  "/app/me": "me",
  "/app/me/settings": "me",
  "/app/me/decorate": "me",
  "/app/me/decorate/box": "me",
  "/app/me/emoticons": "me",
  "/app/me/settings/icon": "me",
  "/app/me/replies": "me",
  "/app/me/envelopes": "me",
};

const isOneOf = <T extends string>(values: readonly T[], value: string): value is T => (values as readonly string[]).includes(value);
const isScreenPath = (path: string): path is AppScreen => Object.hasOwn(SCREENS, path);

/** 주소에서 언어와 끝 빗금을 떼고 웹 앱 화면으로 바꾼다. 웹 앱 밖이면 null. 주소 자체는 보내지 않는다 */
export function screenOf(pathname: string): VitalProps["screen"] | null {
  const path = pathname.replace(/^\/[^/]+/, "").replace(/\/$/, "");
  return isScreenPath(path) ? SCREENS[path] : null;
}

/**
 * LCP와 INP만 web_vital 이벤트로 바꾼다. 웹 앱 밖(쪽지 공유 링크 등)에서 시작한 탐색의 지표, 그 밖의 지표, 모르는 값이면 null.
 * 화면 안 이동을 따로 알리지 않는 브라우저에서는 처음 들어온 주소의 화면으로 센다.
 */
export function toVitalEvent(metric: VitalMetric, pathname: string): VitalProps | null {
  const { metric: metrics, rating: ratings } = EVENTS.web_vital;
  const screen = screenOf(pathname);
  const { name, rating, navigationType } = metric;
  if (!screen || !isOneOf(metrics.values, name) || !isOneOf(ratings.values, rating) || !isOneOf(NAVIGATION_TYPES, navigationType)) return null;
  return { metric: name, value_ms: Math.max(0, Math.round(metric.value)), rating, screen, navigation: navigationType };
}
