import { act, cleanup, render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alley, useSky } from "./Alley";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function SkyProbe() {
  return <span>{useSky()}</span>;
}

describe("지금 하늘(useSky)", () => {
  it("AC-1 서버 렌더와 첫 그림은 낮 하늘이다", () => {
    expect(renderToString(<SkyProbe />)).toContain("day");
  });

  it("AC-1 화면을 연 채로 시각이 바뀌면 5분 안에 하늘을 다시 본다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 8, 58));
    const { result } = renderHook(() => useSky());
    expect(result.current).toBe("morning");
    act(() => vi.advanceTimersByTime(5 * 60 * 1000));
    expect(result.current).toBe("day");
  });

  it("AC-1 탭이 다시 보이면 바로 하늘을 다시 본다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 16, 59));
    const { result } = renderHook(() => useSky());
    expect(result.current).toBe("day");
    vi.setSystemTime(new Date(2026, 10, 28, 19, 40));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBe("night");
  });
});

describe("후미가 사는 골목 그림(Alley)", () => {
  it("AC-1 받은 하늘로 그리고, 우체통은 기본으로 있고 끌 수 있다", () => {
    const { container, rerender } = render(<Alley sky="dusk" />);
    expect(container.querySelector("svg")?.getAttribute("data-sky")).toBe("dusk");
    expect(container.querySelector("[data-part='postbox']")).not.toBeNull();
    rerender(<Alley sky="dusk" postbox={false} />);
    expect(container.querySelector("[data-part='postbox']")).toBeNull();
  });

  it("AC-1 별과 달은 밤하늘에만 있다", () => {
    const { container, rerender } = render(<Alley sky="day" />);
    expect(container.querySelector("[data-part='stars']")).toBeNull();
    rerender(<Alley sky="night" />);
    expect(container.querySelector("[data-part='stars']")).not.toBeNull();
  });
});
