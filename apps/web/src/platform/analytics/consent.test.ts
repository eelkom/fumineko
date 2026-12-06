import { afterEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_OFF_KEY, chooseAnalytics, clearPostHogStorage, isAnalyticsAllowed, isAnalyticsChosen, subscribeAnalyticsChoice } from "./consent";
import { thisDevice } from "./thisDevice";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "globalPrivacyControl");
});

describe("이용 분석 켜기와 끄기", () => {
  it("이용 분석 AC-3 기본은 켜짐이고, 끄면 기기에 남고 보내지 않으며, 다시 켜면 보낸다", () => {
    expect(isAnalyticsChosen()).toBe(true);
    expect(isAnalyticsAllowed()).toBe(true);
    const heard = vi.fn();
    const stop = subscribeAnalyticsChoice(heard);
    chooseAnalytics(false);
    expect(localStorage.getItem(`app-device:${ANALYTICS_OFF_KEY}`)).toBe("1");
    expect(isAnalyticsChosen()).toBe(false);
    expect(isAnalyticsAllowed()).toBe(false);
    chooseAnalytics(true);
    expect(isAnalyticsAllowed()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it("이용 분석 AC-3 다른 탭에서 바꾼 선택도 스위치가 듣는다", () => {
    const heard = vi.fn();
    const stop = subscribeAnalyticsChoice(heard);
    window.dispatchEvent(new StorageEvent("storage"));
    expect(heard).toHaveBeenCalledOnce();
    stop();
    window.dispatchEvent(new StorageEvent("storage"));
    expect(heard).toHaveBeenCalledOnce();
  });

  it("이용 분석 AC-4 GPC 신호나 내 기기 표시가 있으면 켜 두어도 보내지 않는다", () => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true });
    expect(isAnalyticsAllowed()).toBe(false);
    Reflect.deleteProperty(navigator, "globalPrivacyControl");
    vi.spyOn(thisDevice, "isInternal").mockReturnValue(true);
    expect(isAnalyticsAllowed()).toBe(false);
  });

  it("이용 분석 AC-3 저장된 PostHog 익명 식별자와 세션만 지우고 다른 값은 둔다", () => {
    localStorage.setItem("ph_phc_test_posthog", "{}");
    sessionStorage.setItem("ph_phc_test_window_id", "w");
    localStorage.setItem("app-device:analytics-internal", "1");
    clearPostHogStorage();
    expect(localStorage.getItem("ph_phc_test_posthog")).toBeNull();
    expect(sessionStorage.getItem("ph_phc_test_window_id")).toBeNull();
    expect(localStorage.getItem("app-device:analytics-internal")).toBe("1");
  });
});
