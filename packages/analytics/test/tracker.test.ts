import { describe, expect, it, vi } from "vitest";
import { createTracker, sanitize, type AnalyticsEvent } from "../src";

const vital = { metric: "LCP", value_ms: 1200, rating: "good", screen: "today", navigation: "navigate" } as const;


describe("track", () => {
  it("보낼 곳이 없으면 아무 데도 보내지 않는다", () => {
    const { track } = createTracker({ sink: () => null });
    expect(() => track("app_first_opened", {})).not.toThrow();
  });

  it("표와 맞는 이벤트를 보낼 곳에 넘긴다", () => {
    const sent: AnalyticsEvent[] = [];
    const { track } = createTracker({ sink: () => (e) => sent.push(e) });
    track("web_vital", vital);
    expect(sent).toEqual([{ name: "web_vital", props: vital }]);
  });

  it("수집을 원하지 않으면 보내지 않는다", () => {
    const sink = vi.fn();
    const { track } = createTracker({ sink: () => sink, isEnabled: () => false });
    track("app_first_opened", {});
    expect(sink).not.toHaveBeenCalled();
  });

  it("표와 맞지 않으면 통째로 버리고 알린다", () => {
    const sink = vi.fn();
    const onInvalid = vi.fn();
    const { track } = createTracker({ sink: () => sink, onInvalid });
    track("entry_created", { recorded_days: -1, streak: 0, has_note: false });
    track("entry_created", { recorded_days: 1.5, streak: 0, has_note: false });
    track("entry_created", { recorded_days: 1, streak: 0 } as never);
    expect(sink).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalledTimes(3);
  });

  it("보낼 곳의 오류를 앱으로 던지지 않는다", () => {
    const onError = vi.fn();
    const { track } = createTracker({ sink: () => () => { throw new Error("down"); }, onError });
    expect(() => track("app_first_opened", {})).not.toThrow();
    expect(onError).toHaveBeenCalledOnce();
  });

  it("객체에 원래 있는 이름(constructor, __proto__)을 키로 써도 던지지 않고 버린다", () => {
    const { track } = createTracker({ sink: () => vi.fn() });
    expect(() => track("milestone_reached", { constructor: "x" } as never)).not.toThrow();
    expect(sanitize("milestone_reached", { constructor: "x" })).toBeNull();
    expect(sanitize("milestone_reached", JSON.parse('{"__proto__": "x"}'))).toBeNull();
    expect(sanitize("app_first_opened", { toString: "x" })).toBeNull();
  });

  it("모르는 이벤트와 정해진 값 밖의 값을 버린다", () => {
    expect(sanitize("page_viewed", {})).toBeNull();
    expect(sanitize("milestone_reached", { milestone: "moon" })).toBeNull();
    expect(sanitize("milestone_reached", { milestone: "sausage" })).toEqual({ name: "milestone_reached", props: { milestone: "sausage" } });
  });
});
