import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const memory = vi.hoisted(() => ({ recall: vi.fn<(key: string) => string | null>(() => null), remember: vi.fn() }));
vi.mock("@/platform/deviceMemory", () => memory);

const open = async (path: string) => {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  return import("./StripInternalParam");
};

afterEach(() => {
  vi.useRealTimers();
  memory.remember.mockReset();
  window.history.replaceState(null, "", "/");
});

describe("주소의 내 기기 값", () => {
  it.each([
    ["1", "/ko/app?internal=1&utm_source=ig#top", "/ko/app?utm_source=ig#top"],
    ["0", "/ko?internal=0", "/ko"],
  ])("AC-1 AC-2 AC-3 internal=%s를 기억하고, 하이드레이션 효과가 끝난 다음 차례에 주소에서 뗀다", async (value, from, to) => {
    vi.useFakeTimers();
    const { StripInternalParam } = await open(from);
    expect(memory.remember).toHaveBeenCalledWith("analytics-internal", value);
    render(<StripInternalParam />);
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(from);
    vi.runAllTimers();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(to);
  });
});
