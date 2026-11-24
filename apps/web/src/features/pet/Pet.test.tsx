import { FRAME, frontX, linkLayout, REDUCED_MOVE_MS, seamIndices, SETTLE_MS } from "@nobinobi/pet-geometry";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PART, partSelector } from "./parts";
import { Pet } from "./Pet";
import { PetPlay } from "./PetPlay";
import { sampleLinks } from "./fixtures";

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => mockReducedMotion(false));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AC-7 캐릭터 그림은 pet-geometry 배치를 따른다", () => {
  it("AC-7 마디 몸통·이음선·앞몸 자리가 계산 결과와 같다", () => {
    const links = sampleLinks(9);
    const { container } = render(<Pet links={links} scarfColor="red" />);
    const fill = container.querySelector("[data-layer=fill]")!;
    const rects = [...fill.querySelectorAll(partSelector(PART.link))];
    expect(rects.map((r) => [Number(r.getAttribute("x")), Number(r.getAttribute("width"))])).toEqual(
      linkLayout(9).map(({ x, w }) => [x - FRAME.linkOverlap, w + FRAME.linkOverlap * 2]),
    );
    const seams = [...fill.querySelectorAll(partSelector(PART.seam))].map((l) => Number((l as SVGElement).dataset.k));
    expect(seams).toEqual(seamIndices(links.map((l) => l.source)));
    expect(fill.querySelector(partSelector(PART.front))!.getAttribute("transform")).toBe(`translate(${frontX(9 * FRAME.linkW)} 0)`);
  });

  it("AC-11 마디는 한 번의 Tab으로 들어가 화살표로 옮기고 Enter로 고른다", async () => {
    const onSelect = vi.fn();
    const links = sampleLinks(4);
    render(<Pet links={links} scarfColor="red" onSelect={onSelect} linkLabel={(i, n) => `${i + 1}/${n}`} />);
    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "4/4" }));
    await user.keyboard("{ArrowLeft}{ArrowLeft}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(links[1]!.id);
    await user.tab();
    expect(screen.getAllByRole("button").filter((b) => b.getAttribute("tabindex") === "0")).toHaveLength(1);
  });
});

describe("마디가 늘 때", () => {
  const lastWidth = (container: HTMLElement) =>
    [...container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.link)}`)].at(-1)!.getAttribute("width");

  it("이전 길이에서 스프링으로 자라기 시작한다", () => {
    const { container, rerender } = render(<Pet links={sampleLinks(3)} scarfColor="red" />);
    rerender(<Pet links={sampleLinks(4)} scarfColor="red" />);
    expect(lastWidth(container)).toBe("0");
  });

  it("동작 줄이기면 바로 다 자란다", () => {
    mockReducedMotion(true);
    const { container, rerender } = render(<Pet links={sampleLinks(3)} scarfColor="red" />);
    rerender(<Pet links={sampleLinks(4)} scarfColor="red" />);
    expect(lastWidth(container)).toBe(String(FRAME.linkW + FRAME.linkOverlap * 2));
  });
});

describe("AC-8 동작 줄이기", () => {
  it("AC-8 걷지 않고, 동작은 멈춘 한 장면만 보인 뒤 끝난다", () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const onMoveEnd = vi.fn();
    const links = sampleLinks(6);
    const { container, rerender } = render(<PetPlay links={links} scarfColor="red" move={null} onMoveEnd={onMoveEnd} />);
    const stage = container.firstElementChild!;
    expect(stage.className).not.toMatch(/walk/);

    rerender(<PetPlay links={links} scarfColor="red" move="roll" onMoveEnd={onMoveEnd} />);
    act(() => vi.advanceTimersByTime(0));
    const path = container.querySelector(partSelector(PART.bend))!.getAttribute("d") ?? "";
    expect(path.startsWith("M")).toBe(true);
    const before = path;
    act(() => vi.advanceTimersByTime(REDUCED_MOVE_MS / 2));
    expect(container.querySelector(partSelector(PART.bend))!.getAttribute("d")).toBe(before);
    act(() => vi.advanceTimersByTime(REDUCED_MOVE_MS));
    expect(onMoveEnd).toHaveBeenCalledTimes(1);
  });

  it("AC-7 세 동작 모두 마디 몸통 대신 굽는 관으로 그려 무늬와 몸이 함께 움직인다", () => {
    vi.useFakeTimers();
    const links = sampleLinks(5);
    for (const move of ["surf", "stretch", "roll"] as const) {
      const { container, unmount } = render(<PetPlay links={links} scarfColor="red" move={move} />);
      act(() => vi.advanceTimersByTime(SETTLE_MS + 1));
      expect(container.firstElementChild!.className, move).toMatch(/bend/);
      unmount();
    }
  });

  it("AC-8 동작 줄이기가 아니면 걷는다", () => {
    const { container } = render(<PetPlay links={sampleLinks(3)} scarfColor="red" move={null} />);
    expect(container.firstElementChild!.className).toMatch(/walk/);
  });
});
