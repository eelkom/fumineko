import { afterEach, describe, expect, it, vi } from "vitest";
import { createAnalytics, hasGpcOptOut, type AnalyticsEnv } from "./index";
import type { LoadPostHog } from "./posthogSink";

const setup = (env: Partial<AnalyticsEnv> = {}) => {
  const posthog = { capture: vi.fn() };
  const load = vi.fn<LoadPostHog>(async () => posthog);
  const tracker = createAnalytics({ posthogKey: "phc_test", posthogHost: undefined, isDev: false, isBrowser: () => true, load, ...env });
  return { ...tracker, posthog, load };
};

/** SDK를 불러온 뒤 모은 이벤트를 보낼 때까지 기다린다 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "globalPrivacyControl");
});

describe("분석 입구", () => {
  it("AC-3 브라우저가 GPC 신호를 보내면 수집하지 않는다", () => {
    expect(hasGpcOptOut({ globalPrivacyControl: true } as never)).toBe(true);
    expect(hasGpcOptOut({ globalPrivacyControl: false } as never)).toBe(false);
    expect(hasGpcOptOut({} as never)).toBe(false);
    expect(hasGpcOptOut(undefined)).toBe(false);
  });

  it("키가 없으면 SDK를 불러오지 않고 아무 데도 보내지 않는다", async () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const { track, load } = setup({ posthogKey: undefined });
    track("login_completed", {});
    await settle();
    expect(load).not.toHaveBeenCalled();
    expect(debug).not.toHaveBeenCalled();
  });

  it("개발 서버에서는 키가 있어도 PostHog로 보내지 않고 콘솔에만 남긴다", () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const { track, load } = setup({ isDev: true });
    track("login_completed", {});
    expect(load).not.toHaveBeenCalled();
    expect(debug).toHaveBeenCalledWith("[analytics]", "login_completed", {});
  });

  it("서버에서 그릴 때는 키가 있어도 보내지 않는다", async () => {
    const { track, load } = setup({ isBrowser: () => false });
    track("login_completed", {});
    await settle();
    expect(load).not.toHaveBeenCalled();
  });

  it("track한 이벤트가 이름과 속성 그대로 PostHog로 간다. SDK는 처음 한 번만 불러온다", async () => {
    const { track, load, posthog } = setup();
    track("login_completed", {});
    track("entry_created", { recorded_days: 2, streak: 2, has_note: true });
    await settle();
    track("milestone_reached", { milestone: "pencil" });
    expect(load).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledWith("phc_test", "https://us.i.posthog.com");
    expect(posthog.capture.mock.calls).toEqual([
      ["login_completed", {}],
      ["entry_created", { recorded_days: 2, streak: 2, has_note: true }],
      ["milestone_reached", { milestone: "pencil" }],
    ]);
  });

  it("주소를 주면 그곳으로 보낸다", async () => {
    const { track, load } = setup({ posthogHost: "https://eu.i.posthog.com" });
    track("login_completed", {});
    await settle();
    expect(load).toHaveBeenCalledWith("phc_test", "https://eu.i.posthog.com");
  });

  it("AC-3 한 줄 기록이나 이름을 끼운 이벤트는 PostHog로 가지 않는다", async () => {
    const { track, load, posthog } = setup();
    track("entry_created", { recorded_days: 1, streak: 1, has_note: true, note: "오늘 너무 힘들었다" } as never);
    track("login_completed", { name: "후미" } as never);
    await settle();
    expect(load).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("AC-3 GPC 신호가 있으면 SDK를 불러오지 않는다", async () => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true });
    const { track, load } = setup();
    track("login_completed", {});
    await settle();
    expect(load).not.toHaveBeenCalled();
  });

  it("내 기기 AC-1 표시가 있으면 SDK를 불러오지도 보내지도 않는다", async () => {
    const { track, load, posthog } = setup({ isInternal: () => true });
    track("login_completed", {});
    track("entry_created", { recorded_days: 1, streak: 1, has_note: false });
    await settle();
    expect(load).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("내 기기 AC-3 표시가 꺼지면 다시 보낸다", async () => {
    let internal = true;
    const { track, posthog } = setup({ isInternal: () => internal });
    track("login_completed", {});
    internal = false;
    track("share_opened", {});
    await settle();
    expect(posthog.capture.mock.calls).toEqual([["share_opened", {}]]);
  });

  it("내 기기 표시가 있으면 개발 서버의 콘솔에도 남기지 않는다", () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const { track } = setup({ isDev: true, isInternal: () => true });
    track("login_completed", {});
    expect(debug).not.toHaveBeenCalled();
  });
});
