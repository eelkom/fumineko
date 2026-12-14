import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStageView } from "./useStageView";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

const rect = (left: number, width: number) => ({ left, width, top: 0, height: 10, x: left, y: 0, right: left + width, bottom: 10, toJSON: () => ({}) });

/** 폭 100인 무대에 마디 우표 넷(0~3번, 가운데 25, 75, 125, 175)을 문서 순서와 다르게 둔다. 같은 번호가 두 번 있으면 처음 것이 자리다 */
function stage() {
  document.body.innerHTML = `
    <div id="scroller">
      <g data-part="pattern" data-k="2"></g>
      <g data-part="pattern" data-k="0"></g>
      <g data-part="pattern" data-k="3"></g>
      <g data-part="pattern" data-k="1"></g>
      <g data-part="pattern" data-k="1"></g>
    </div>`;
  const el = document.getElementById("scroller")!;
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rect(0, 100));
  Object.defineProperty(el, "clientWidth", { value: 100 });
  const stamps = [...el.querySelectorAll("[data-part='pattern']")];
  const [two, zero, three, one, oneAgain] = stamps;
  vi.spyOn(zero!, "getBoundingClientRect").mockReturnValue(rect(15, 20));
  vi.spyOn(one!, "getBoundingClientRect").mockReturnValue(rect(65, 20));
  vi.spyOn(oneAgain!, "getBoundingClientRect").mockReturnValue(rect(500, 20));
  vi.spyOn(two!, "getBoundingClientRect").mockReturnValue(rect(115, 20));
  vi.spyOn(three!, "getBoundingClientRect").mockReturnValue(rect(165, 20));
  el.scrollTo = vi.fn() as never;
  return el;
}

describe("무대에 보이는 마디", () => {
  it("마디 우표를 번호로 찾아, 무대 폭 안에 가운데가 든 마디 범위를 알리고 goTo는 그 마디를 가운데로 데려온다", () => {
    const el = stage();
    const { result } = renderHook(() => useStageView({ current: el }, 4, true));
    expect(result.current.view).toEqual({ first: 0, last: 1 });
    result.current.goTo(2);
    expect(el.scrollTo).toHaveBeenCalledWith({ left: 75, behavior: "auto" });
    result.current.goTo(3);
    expect(el.scrollTo).toHaveBeenLastCalledWith({ left: 125, behavior: "auto" });
  });

  it("우표가 없는 번호로는 움직이지 않는다", () => {
    const el = stage();
    const { result } = renderHook(() => useStageView({ current: el }, 5, false));
    result.current.goTo(4);
    expect(el.scrollTo).not.toHaveBeenCalled();
  });
});
