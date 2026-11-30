import { FRAME, frontX, linkLayout, REDUCED_MOVE_MS, seamIndices, SETTLE_MS } from "@fumineko/pet-geometry";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHARACTERS } from "@fumineko/domain";
import { readFileSync } from "node:fs";
import { MARK, PART, partSelector } from "./parts";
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
    const { container } = render(<Pet links={links} moodColor="red" />);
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
    render(<Pet links={links} moodColor="red" onSelect={onSelect} linkLabel={(i, n) => `${i + 1}/${n}`} />);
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
    const { container, rerender } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    rerender(<Pet links={sampleLinks(4)} moodColor="red" />);
    expect(lastWidth(container)).toBe("0");
  });

  it("동작 줄이기면 바로 다 자란다", () => {
    mockReducedMotion(true);
    const { container, rerender } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    rerender(<Pet links={sampleLinks(4)} moodColor="red" />);
    expect(lastWidth(container)).toBe(String(FRAME.linkW + FRAME.linkOverlap * 2));
  });
});

describe("AC-8 동작 줄이기", () => {
  it("AC-8 걷지 않고, 동작은 멈춘 한 장면만 보인 뒤 끝난다", () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const onMoveEnd = vi.fn();
    const links = sampleLinks(6);
    const { container, rerender } = render(<PetPlay links={links} moodColor="red" move={null} onMoveEnd={onMoveEnd} />);
    const stage = container.firstElementChild!;
    expect(stage.className).not.toMatch(/walk/);

    rerender(<PetPlay links={links} moodColor="red" move="roll" onMoveEnd={onMoveEnd} />);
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
      const { container, unmount } = render(<PetPlay links={links} moodColor="red" move={move} />);
      act(() => vi.advanceTimersByTime(SETTLE_MS + 1));
      expect(container.firstElementChild!.className, move).toMatch(/bend/);
      unmount();
    }
  });

  it("AC-8 동작 줄이기가 아니면 걷는다", () => {
    const { container } = render(<PetPlay links={sampleLinks(3)} moodColor="red" move={null} />);
    expect(container.firstElementChild!.className).toMatch(/walk/);
  });
});

describe("후미와 친구 캐릭터", () => {
  const mark = (c: Element, m: string) => c.querySelectorAll(`[data-mark="${m}"]`);
  // 머리 모양 표시는 모든 캐릭터에 있고, 나머지는 후미만의 표시다
  const FUMI_ONLY = [MARK.stripes, MARK.collar, MARK.envelope, MARK.seal];

  it("AC-1 캐릭터를 주지 않으면 후미이고 알아보는 표시 넷이 보인다", () => {
    const { container } = render(<Pet links={sampleLinks(3)} moodColor="var(--color-mood-4)" />);
    // 마디 허리
    expect(container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.link)}`)).toHaveLength(3);
    // 이마 세 줄 무늬는 한 획에 세 줄이다
    const stripes = mark(container, MARK.stripes);
    expect(stripes).toHaveLength(1);
    expect(stripes[0]!.getAttribute("d")!.match(/M/g)).toHaveLength(3);
    expect(mark(container, MARK.collar)).toHaveLength(1);
    expect(mark(container, MARK.envelope)).toHaveLength(1);
    expect(mark(container, MARK.seal)[0]!.getAttribute("fill")).toBe("var(--color-mood-4)");
    expect(mark(container, MARK.head).length).toBeGreaterThan(0);
  });

  it.each(["soba", "pote", "yuzu"] as const)("AC-1 친구 %s는 후미의 무늬와 봉투를 쓰지 않는다", (c) => {
    const { container } = render(<Pet character={c} links={sampleLinks(3)} moodColor="red" />);
    for (const m of FUMI_ONLY) expect(mark(container, m), m).toHaveLength(0);
    expect(mark(container, MARK.head).length).toBeGreaterThan(0);
    expect(container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.link)}`)).toHaveLength(3);
  });

  it.each(CHARACTERS)("AC-2 %s도 마디 배치가 같고 발이 같은 바닥에 선다", (c) => {
    const { container } = render(<Pet character={c} links={sampleLinks(4)} moodColor="red" />);
    const rects = [...container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.link)}`)];
    expect(rects.map((r) => Number(r.getAttribute("x")))).toEqual(linkLayout(4).map(({ x }) => x - FRAME.linkOverlap));
    const drop = container.querySelector("[data-layer=fill]")!.getAttribute("transform");
    expect(drop).toMatch(/^translate\(0 \d+\)$/);
  });

  it("AC-5 표정은 평소와 기쁨뿐이고 슬픈 표정 규칙이 없다", () => {
    const css = readFileSync("src/entities/pet/Pet.module.css", "utf8");
    expect(css).not.toMatch(/\.sad\b/);
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" mood="happy" />);
    expect(container.firstElementChild!.getAttribute("class")).toMatch(/happy/);
  });
});

describe("FR-REWARD-01 무대의 기록 마디는 우표다", () => {
  const stamps = (container: HTMLElement) => [...container.querySelectorAll(`${partSelector(PART.pattern)} rect[stroke-dasharray]`)];

  it("각진 모서리에 그 캐릭터 털색 점선 톱니를 두르고, 선물 마디에는 우표가 없다", () => {
    const links = sampleLinks(4);
    const { container } = render(<Pet links={links} moodColor="red" character="fumi" />);
    const found = stamps(container);
    expect(found).toHaveLength(links.filter((l) => l.source !== "gift").length);
    for (const r of found) {
      expect([r.getAttribute("rx"), r.getAttribute("stroke"), r.getAttribute("stroke-width"), r.getAttribute("stroke-dasharray"), r.getAttribute("stroke-linecap")]).toEqual([null, "#DAD5CD", "2", "0 3.4", "round"]);
    }
    cleanup();
    const pote = render(<Pet links={links} moodColor="red" character="pote" />);
    expect(stamps(pote.container).map((r) => r.getAttribute("stroke"))).toEqual(found.map(() => "#E7A15E"));
  });
});
