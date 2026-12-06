import { recall, remember } from "@/platform/deviceMemory";
import { hasGpcOptOut } from "./gpc";
import { thisDevice } from "./thisDevice";

/** 설정에서 이용 분석을 끈 기기는 "1"을 남긴다 */
export const ANALYTICS_OFF_KEY = "analytics-off";

/** PostHog SDK가 익명 식별자와 세션을 남기는 저장소 키의 앞부분 */
const POSTHOG_STORAGE_PREFIX = "ph_";

const listeners = new Set<() => void>();

/** 사용자가 설정에서 이용 분석을 켜 두었는가(기본 켜짐). 화면의 스위치가 보여 주는 값이다 */
export const isAnalyticsChosen = (): boolean => recall(ANALYTICS_OFF_KEY) !== "1";

/**
 * 이 브라우저가 분석을 보내도 되는가. 사용자의 끄기, GPC 신호, 내 기기 표시를 한 곳에서 함께 본다.
 * PostHog 이용 분석과 Vercel 방문 통계가 모두 이 판정을 따른다
 */
export const isAnalyticsAllowed = (): boolean => isAnalyticsChosen() && !hasGpcOptOut() && !thisDevice.isInternal();

/** 저장소에 남은 PostHog 익명 식별자와 세션을 지운다 */
export function clearPostHogStorage(): void {
  for (const storage of [globalThis.localStorage, globalThis.sessionStorage]) {
    try {
      if (!storage) continue;
      const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key): key is string => key?.startsWith(POSTHOG_STORAGE_PREFIX) ?? false);
      for (const key of keys) storage.removeItem(key);
    } catch {
      // 저장소를 쓸 수 없으면 남은 것도 없다
    }
  }
}

/** 설정의 선택을 기기에 남기고 스위치에 알린다 */
export function chooseAnalytics(on: boolean): void {
  remember(ANALYTICS_OFF_KEY, on ? "0" : "1");
  for (const listener of listeners) listener();
}

/** 스위치가 선택의 변화를 듣는다(useSyncExternalStore). 다른 탭에서 바꾼 것도 듣는다 */
export function subscribeAnalyticsChoice(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
