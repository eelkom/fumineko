import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRub } from "./useRub";

afterEach(() => vi.useRealTimers());

const at = (clientX: number) => ({ clientX, clientY: 0 }) as never;

describe("문지르기", () => {
  it("AC-2 한 번 누른 채 오래 문질러도 쓰다듬기는 한 번만 센다", () => {
    const onRub = vi.fn();
    const { result } = renderHook(() => useRub(onRub));
    act(() => result.current.handlers.onPointerDown(at(0)));
    for (let x = 40; x <= 400; x += 40) act(() => result.current.handlers.onPointerMove(at(x % 80)));
    expect(onRub).toHaveBeenCalledTimes(1);
    expect(result.current.purring).toBe(true);
    act(() => result.current.handlers.onPointerUp());
    act(() => result.current.handlers.onPointerDown(at(0)));
    act(() => result.current.handlers.onPointerMove(at(70)));
    expect(onRub).toHaveBeenCalledTimes(2);
  });

  it("AC-2 골골은 문지르기를 멈추면 잠시 뒤 그친다", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useRub(() => {}));
    act(() => result.current.handlers.onPointerDown(at(0)));
    act(() => result.current.handlers.onPointerMove(at(70)));
    expect(result.current.purring).toBe(true);
    act(() => vi.advanceTimersByTime(2400));
    expect(result.current.purring).toBe(false);
  });

  it("AC-2 손을 뗀 뒤 지나가는 움직임은 문지르기가 아니다", () => {
    const onRub = vi.fn();
    const { result } = renderHook(() => useRub(onRub));
    act(() => result.current.handlers.onPointerDown(at(0)));
    act(() => result.current.handlers.onPointerLeave());
    act(() => result.current.handlers.onPointerMove(at(200)));
    expect(onRub).not.toHaveBeenCalled();
    expect(result.current.consumeRubbed()).toBe(false);
  });
});
