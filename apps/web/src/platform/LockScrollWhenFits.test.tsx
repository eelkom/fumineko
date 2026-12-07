import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LockScrollWhenFits } from "./LockScrollWhenFits";

let resize: () => void = () => {};
const root = document.documentElement;
const setHeights = (content: number, screen: number) => {
  Object.defineProperty(root, "scrollHeight", { configurable: true, value: content });
  Object.defineProperty(root, "clientHeight", { configurable: true, value: screen });
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  root.style.overscrollBehaviorY = "";
});

describe("내용이 화면에 들어가면 스크롤 고정", () => {
  it("AC-3 내용이 화면 높이 안이면 위아래 튕김을 끈다", () => {
    setHeights(800, 874);
    render(<LockScrollWhenFits />);
    expect(root.style.overscrollBehaviorY).toBe("none");
  });

  it("AC-3 내용이 늘어 넘치면 다시 켜고, 줄어 들어가면 다시 끈다", () => {
    setHeights(800, 874);
    render(<LockScrollWhenFits />);
    setHeights(1400, 874);
    act(() => resize());
    expect(root.style.overscrollBehaviorY).toBe("");
    setHeights(874, 874);
    act(() => resize());
    expect(root.style.overscrollBehaviorY).toBe("none");
  });

  it("AC-3 키보드처럼 화면 높이가 줄어 넘치면 다시 켠다", () => {
    setHeights(800, 874);
    render(<LockScrollWhenFits />);
    setHeights(800, 500);
    act(() => window.dispatchEvent(new Event("resize")));
    expect(root.style.overscrollBehaviorY).toBe("");
  });

  it("화면에서 사라지면 원래대로 둔다", () => {
    setHeights(800, 874);
    const { unmount } = render(<LockScrollWhenFits />);
    unmount();
    expect(root.style.overscrollBehaviorY).toBe("");
  });
});
