import { describe, expect, it, vi } from "vitest";
import { createPostHogSink } from "./posthogSink";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const opened = { name: "login_completed", props: {} } as const;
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
    const posthog = { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() };
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => posthog, onError: vi.fn() });
    for (let streak = 0; streak < 60; streak++) sink({ name: "entry_created", props: { recorded_days: 1, streak, has_note: false } });
    await settle();
    expect(posthog.capture).toHaveBeenCalledTimes(50);
    expect(posthog.capture.mock.calls[0]?.[1]).toMatchObject({ streak: 10 });
  });

  it("보내다 하나가 실패해도 알리고 나머지는 보낸다", async () => {
    const onError = vi.fn();
    const capture = vi.fn((name: string) => {
      if (name === "login_completed") throw new Error("bad");
    });
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => ({ capture, identify: vi.fn(), reset: vi.fn() }), onError });
    sink(opened);
    sink({ name: "milestone_reached", props: { milestone: "pencil" } });
    await settle();
    sink({ name: "milestone_reached", props: { milestone: "pencil" } });
    expect(onError).toHaveBeenCalledOnce();
    expect(capture.mock.calls.map(([name]) => name)).toEqual(["login_completed", "milestone_reached", "milestone_reached"]);
  });

  it("계정 잇기와 새 식별자도 불러오는 동안 이벤트와 같은 줄에 모았다가 순서대로 한다", async () => {
    const order: string[] = [];
    const posthog = { capture: vi.fn((name: string) => order.push(name)), identify: vi.fn((id: string) => order.push(`identify:${id}`)), reset: vi.fn(() => order.push("reset")) };
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => posthog, onError: vi.fn() });
    sink(opened);
    sink.identify("abc");
    sink.reset();
    await settle();
    expect(order).toEqual(["login_completed", "identify:abc", "reset"]);
  });

  it("discardPending은 모아 둔 일을 버리고, 불러오지 않았으면 SDK를 부르지 않는다", async () => {
    const load = vi.fn(async () => ({ capture: vi.fn(), identify: vi.fn(), reset: vi.fn() }));
    const idle = createPostHogSink({ key: "phc_test", host: HOST, load, onError: vi.fn() });
    idle.discardPending();
    await settle();
    expect(load).not.toHaveBeenCalled();

    const posthog = { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() };
    const onDiscarded = vi.fn();
    const late = createPostHogSink({ key: "phc_test", host: HOST, load: async () => posthog, onError: vi.fn(), onDiscarded });
    late(opened);
    late.discardPending();
    await settle();
    expect(posthog.capture).not.toHaveBeenCalled();
    // 불러오는 동안 버렸으면 다 불러온 뒤 기기 식별자까지 바꾸고 저장소를 지운다
    expect(posthog.reset).toHaveBeenCalledWith(true);
    expect(onDiscarded).toHaveBeenCalledOnce();
    late.discardPending();
    expect(posthog.reset).toHaveBeenCalledTimes(2);
    expect(onDiscarded).toHaveBeenCalledTimes(2);
  });

  it("로그아웃의 새 식별자는 기기 식별자까지 바꾼다", async () => {
    const posthog = { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() };
    const sink = createPostHogSink({ key: "phc_test", host: HOST, load: async () => posthog, onError: vi.fn() });
    sink.reset();
    await settle();
    expect(posthog.reset).toHaveBeenCalledWith(true);
  });
});
