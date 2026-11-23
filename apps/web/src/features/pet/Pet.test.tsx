import { FRAME, frontX, linkLayout, seamIndices } from "@nobinobi/pet-geometry";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Pet } from "./Pet";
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
afterEach(cleanup);

describe("AC-7 캐릭터 그림은 pet-geometry 배치를 따른다", () => {
  it("AC-7 마디 몸통·이음선·앞몸 자리가 계산 결과와 같다", () => {
    const links = sampleLinks(9);
    const { container } = render(<Pet links={links} scarfColor="red" />);
    const fill = container.querySelector("[data-layer=fill]")!;
    const rects = [...fill.querySelectorAll("[data-part=link]")];
    expect(rects.map((r) => [Number(r.getAttribute("x")), Number(r.getAttribute("width"))])).toEqual(
      linkLayout(9).map(({ x, w }) => [x - FRAME.linkOverlap, w + FRAME.linkOverlap * 2]),
    );
    const seams = [...fill.querySelectorAll("[data-part=seam]")].map((l) => Number((l as SVGElement).dataset.k));
    expect(seams).toEqual(seamIndices(links.map((l) => l.source)));
    expect(fill.querySelector("[data-part=front]")!.getAttribute("transform")).toBe(`translate(${frontX(9 * FRAME.linkW)} 0)`);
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
    [...container.querySelectorAll("[data-layer=fill] [data-part=link]")].at(-1)!.getAttribute("width");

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
