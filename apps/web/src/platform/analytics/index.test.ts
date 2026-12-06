import { afterEach, describe, expect, it, vi } from "vitest";
import { accountAnalyticsId, createAnalytics, hasGpcOptOut, type AnalyticsEnv } from "./index";
import { createFirstTouchMemory } from "./firstTouch";
import type { LoadPostHog } from "./posthogSink";

const setup = (env: Partial<AnalyticsEnv> = {}) => {
  const posthog = { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() };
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
    const { track, load, posthog } = setup({ isAllowed: () => false });
    track("login_completed", {});
    track("entry_created", { recorded_days: 1, streak: 1, has_note: false });
    await settle();
    expect(load).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("내 기기 AC-3 표시가 꺼지면 다시 보낸다", async () => {
    let internal = true;
    const { track, posthog } = setup({ isAllowed: () => !internal });
    track("login_completed", {});
    internal = false;
    track("share_opened", {});
    await settle();
    expect(posthog.capture.mock.calls).toEqual([["share_opened", {}]]);
  });

  it("내 기기 표시가 있으면 개발 서버의 콘솔에도 남기지 않는다", () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const { track } = setup({ isDev: true, isAllowed: () => false });
    track("login_completed", {});
    expect(debug).not.toHaveBeenCalled();
  });

  it("이용 분석 AC-2 계정 잇기와 새 식별자는 PostHog로 가고, 보내면 안 되는 브라우저에서는 SDK도 부르지 않는다", async () => {
    const allowed = setup();
    allowed.identify("hash");
    allowed.reset();
    await settle();
    expect(allowed.posthog.identify).toHaveBeenCalledWith("hash");
    expect(allowed.posthog.reset).toHaveBeenCalledOnce();

    const blocked = setup({ isAllowed: () => false });
    blocked.identify("hash");
    blocked.reset();
    await settle();
    expect(blocked.load).not.toHaveBeenCalled();
  });

  it("이용 분석 AC-3 discardPending은 모아 둔 이벤트를 보내지 않는다", async () => {
    const { track, discardPending, posthog } = setup();
    track("login_completed", {});
    discardPending();
    await settle();
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});

describe("AC-4 처음 채널은 모든 이벤트에 실린다", () => {
  const device = () => {
    const store = new Map<string, string>();
    return createFirstTouchMemory({ recall: (key) => store.get(key) ?? null, remember: (key, value) => void store.set(key, value) });
  };

  it("AC-4 처음 연 페이지에서 남긴 채널, 소재, 페이지가 그 뒤 모든 이벤트에 붙고, 새 식별자로 바꾼 뒤에도 그대로다", async () => {
    const { track, reset, rememberFirstTouch, posthog } = setup({ firstTouch: device() });
    rememberFirstTouch({ channel: "kakao", creative: "b" }, "note");
    track("app_first_opened", { in_app: true, src: "direct", channel: "kakao", creative: "b" });
    track("login_completed", {});
    reset();
    rememberFirstTouch({ channel: "search", creative: "none" }, "app");
    track("app_visited", { days_since_first: 1 });
    await settle();
    const props = posthog.capture.mock.calls.map(([, sent]) => sent as Record<string, unknown>);
    expect(props.map((p) => [p.first_channel, p.first_creative, p.first_page])).toEqual([
      ["kakao", "b", "note"],
      ["kakao", "b", "note"],
      ["kakao", "b", "note"],
    ]);
    expect(props[1]).toEqual({ first_channel: "kakao", first_creative: "b", first_page: "note" });
  });

  it("AC-4 남긴 값이 없는 브라우저의 이벤트에는 처음 채널 속성을 싣지 않는다", async () => {
    const { track, posthog } = setup({ firstTouch: device() });
    track("login_completed", {});
    await settle();
    expect(posthog.capture).toHaveBeenCalledWith("login_completed", {});
  });

  it("AC-4 AC-5 보내면 안 되는 브라우저에서도 처음 채널은 기기에 남기만 하고 보내지 않는다", async () => {
    const firstTouch = device();
    const { track, rememberFirstTouch, load } = setup({ firstTouch, isAllowed: () => false });
    rememberFirstTouch({ channel: "instagram", creative: "none" }, "note");
    track("login_completed", {});
    await settle();
    expect(firstTouch.load()).toEqual({ first_channel: "instagram", first_creative: "none", first_page: "note" });
    expect(load).not.toHaveBeenCalled();
  });
});

describe("계정의 익명 분석 식별자", () => {
  it("이용 분석 AC-2 64자 해시이고 계정 식별자 원본을 담지 않으며, 같은 계정이면 늘 같다", async () => {
    const id = "6f1c2b8e-0000-4000-8000-1234567890ab";
    const hashed = await accountAnalyticsId(id);
    // 모바일 앱도 같은 값을 만들어야 하는 계약이다: SHA-256("fumineko:" + 계정 식별자)의 16진수
    expect(hashed).toBe("5ffb3e6be8c3139807c6be1c670714a2528353e2bc682827b693d47c117d9624");
    expect(hashed).not.toContain("6f1c2b8e");
    expect(await accountAnalyticsId(id)).toBe(hashed);
    expect(await accountAnalyticsId("other")).not.toBe(hashed);
  });
});
