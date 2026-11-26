import { describe, expect, it, vi } from "vitest";
import { createPostHogSink } from "./posthogSink";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const opened = { name: "app_first_opened", props: {} } as const;
const HOST = "https://us.i.posthog.com";

describe("PostHog로 보내는 곳", () => {
  it("불러오지 못하면 알리고, 모은 이벤트를 버리고, 다시 불러오지 않는다", async () => {
    const onError = vi.fn();
    const load = vi.fn(async () => {
      throw new Error("blocked");
    });
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load, onError });
    sink(opened);
    sink(opened);
    await settle();
    sink(opened);
    await settle();
    expect(load).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledOnce();
  });

  it("불러오는 동안 모으는 이벤트는 최근 50개까지다", async () => {
    const posthog = { capture: vi.fn() };
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => posthog, onError: vi.fn() });
    for (let streak = 0; streak < 60; streak++) sink({ name: "entry_created", props: { recorded_days: 1, streak, has_note: false } });
    await settle();
    expect(posthog.capture).toHaveBeenCalledTimes(50);
    expect(posthog.capture.mock.calls[0]?.[1]).toMatchObject({ streak: 10 });
  });

  it("보내다 하나가 실패해도 알리고 나머지는 보낸다", async () => {
    const onError = vi.fn();
    const capture = vi.fn((name: string) => {
      if (name === "app_first_opened") throw new Error("bad");
    });
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => ({ capture }), onError });
    sink(opened);
    sink({ name: "milestone_reached", props: { milestone: "sausage" } });
    await settle();
    sink({ name: "milestone_reached", props: { milestone: "sausage" } });
    expect(onError).toHaveBeenCalledOnce();
    expect(capture.mock.calls.map(([name]) => name)).toEqual(["app_first_opened", "milestone_reached", "milestone_reached"]);
  });
});
