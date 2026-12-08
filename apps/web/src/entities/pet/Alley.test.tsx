import { act, cleanup, render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alley, ALLEY_GROUND_INSET, bandTopInset, useSky } from "./Alley";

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

  it("무대 AC-2 아침과 낮과 저녁은 해와 구름 셋과 굴뚝 연기, 밤은 달과 별 다섯과 불 켜진 창 셋이다", () => {
    const { container, rerender } = render(<Alley sky="morning" />);
    for (const sky of ["morning", "day", "dusk"] as const) {
      rerender(<Alley sky={sky} />);
      expect(container.querySelector("svg")?.getAttribute("data-scene")).toBe("day");
      expect(container.querySelectorAll("[data-sky-item='sun']")).toHaveLength(1);
      expect(container.querySelectorAll("[data-sky-item='cloud']")).toHaveLength(3);
      expect(container.querySelector("[data-part='smoke']")).not.toBeNull();
      expect(container.querySelector("[data-part='stars']")).toBeNull();
      expect(container.querySelectorAll("[data-window='lit']")).toHaveLength(0);
    }
    rerender(<Alley sky="night" />);
    expect(container.querySelector("svg")?.getAttribute("data-scene")).toBe("night");
    expect(container.querySelectorAll("[data-sky-item='moon']")).toHaveLength(1);
    expect(container.querySelectorAll("[data-sky-item='star']")).toHaveLength(5);
    expect(container.querySelectorAll("[data-window='lit']")).toHaveLength(3);
    expect(container.querySelectorAll("[data-window]")).toHaveLength(4);
    expect(container.querySelector("[data-part='smoke']")).toBeNull();
  });

  it("무대 AC-2 바탕은 칠하지 않고 집 세 채는 낮 0.5, 밤 0.6 불투명도다. 엽서는 흰 종이를 깐다", () => {
    const { container, rerender } = render(<Alley sky="day" />);
    expect(container.querySelector("svg > rect")).toBeNull();
    expect(container.querySelector("[data-part='houses']")?.getAttribute("opacity")).toBe("0.5");
    rerender(<Alley sky="night" />);
    expect(container.querySelector("[data-part='houses']")?.getAttribute("opacity")).toBe("0.6");
    rerender(<Alley sky="day" paper />);
    expect(container.querySelector("svg > rect")?.getAttribute("fill")).toBe("#ffffff");
  });

  it("무대 AC-3 집 몸통은 허리 우표 띠 윗선에서 끝나고 땅 선은 그 아래 발바닥 자리를 지난다", () => {
    const { container } = render(<Alley sky="day" height={240} bandTop={72} />);
    // 집 묶음은 높이 56이고 아래 끝이 띠 윗선(무대 아래에서 72)이다
    expect(container.querySelector("[data-part='houses']")?.getAttribute("transform")).toBe(`translate(5 ${240 - 72 - 56})`);
    expect(container.querySelector("[data-part='ground']")?.getAttribute("y1")).toBe(String(240 - ALLEY_GROUND_INSET));
    expect(bandTopInset(22, 1)).toBe(72);
  });

  it("무대 AC-3 하늘만 감싼 요소가 준 사각형(말풍선 둘레)을 비우고, 집과 땅 선과 우체통은 비우지 않는다", () => {
    const { container } = render(<Alley sky="night" />);
    const clearing = container.querySelector<SVGRectElement>("[data-part='clearing']");
    expect(clearing?.style.getPropertyValue("x")).toBe("var(--clear-x, 0px)");
    const maskId = clearing?.closest("mask")?.id;
    const masked = container.querySelector(`[mask='url(#${maskId})']`);
    expect(masked?.querySelector("[data-part='stars']")).not.toBeNull();
    for (const part of ["houses", "ground", "postbox"]) expect(masked?.querySelector(`[data-part='${part}']`)).toBeNull();
  });
});
