import { FRAME, frontX, linkLayout, REDUCED_MOVE_MS, SETTLE_MS, waistJoints, waistPath } from "@fumineko/pet-geometry";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHARACTERS } from "@fumineko/domain";
import { MotionDurationBump } from "@fumineko/tokens";
import { readFileSync } from "node:fs";
import { INK } from "./art/common";
import { CHARACTER_ART } from "./art/index";
import { CharacterFace } from "./CharacterFace";
import { EXPRESSIONS } from "./expression";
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
  it("AC-7 허리 윤곽·이음매·우표·앞몸 자리가 계산 결과와 같다", () => {
    const links = sampleLinks(9);
    const { container } = render(<Pet links={links} moodColor="red" />);
    const fill = container.querySelector("[data-layer=fill]")!;
    expect(fill.querySelector(partSelector(PART.waist))!.getAttribute("d")).toBe(waistPath(waistJoints(9), 57, 85));
    const seams = [...fill.querySelectorAll(partSelector(PART.seam))].map((l) => Number(l.getAttribute("x1")));
    expect(seams).toEqual(waistJoints(9));
    const stamps = [...fill.querySelectorAll(partSelector(PART.pattern))].map((g) => g.getAttribute("transform"));
    expect(stamps).toEqual(linkLayout(9).map(({ x }) => `translate(${x} 0)`));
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
  const waistOf = (container: HTMLElement) => container.querySelector(`[data-layer=fill] ${partSelector(PART.waist)}`)!.getAttribute("d");
  const lastStamp = (container: HTMLElement) => [...container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.pattern)}`)].at(-1)!.getAttribute("transform");

  it("이전 길이에서 자라기 시작한다", () => {
    const { container, rerender } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    rerender(<Pet links={sampleLinks(4)} moodColor="red" />);
    expect(waistOf(container)).toBe(waistPath(waistJoints(4, 3 * FRAME.linkW), 57, 85));
    expect(lastStamp(container)).toMatch(/scale\(0\.000 1\)$/);
  });

  it("모션 토큰 bump 시간이 지나면 새 길이에 닿는다", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "performance"] });
    const { container, rerender } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    rerender(<Pet links={sampleLinks(4)} moodColor="red" />);
    act(() => vi.advanceTimersByTime(MotionDurationBump.value / 2));
    expect(waistOf(container)).not.toBe(waistPath(waistJoints(4, 3 * FRAME.linkW), 57, 85));
    act(() => vi.advanceTimersByTime(MotionDurationBump.value));
    expect(waistOf(container)).toBe(waistPath(waistJoints(4), 57, 85));
    vi.useRealTimers();
  });

  it("힘든 날(quiet)은 기뻐하는 몸짓 없이 꾹꾹이만 한다", () => {
    const { container } = render(<Pet links={sampleLinks(3)} moodColor="red" mood="quiet" />);
    const root = container.querySelector("svg")!;
    expect(root.getAttribute("class")).toContain("quiet");
    expect(root.getAttribute("class")).not.toContain("happy");
  });


  it("동작 줄이기면 바로 다 자란다", () => {
    mockReducedMotion(true);
    const { container, rerender } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    rerender(<Pet links={sampleLinks(4)} moodColor="red" />);
    expect(waistOf(container)).toBe(waistPath(waistJoints(4), 57, 85));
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

  it("AC-1 캐릭터를 주지 않으면 후미이고, 다리 없이 누운 흰 몸에 우표 마디가 이어진다", () => {
    const { container } = render(<Pet links={sampleLinks(3)} moodColor="var(--color-mood-4)" />);
    expect(container.firstElementChild!.getAttribute("data-character")).toBe("fumi");
    // 한 몸 허리에 마디 우표 셋
    expect(container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.waist)}`)).toHaveLength(1);
    expect(container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.pattern)}`)).toHaveLength(3);
    // 다리가 없다
    expect(container.querySelector("[class*=leg]")).toBeNull();
    expect(mark(container, MARK.head).length).toBeGreaterThan(0);
  });

  it.each(["soba", "pote", "yuzu"] as const)("AC-1 친구 %s도 머리 모양과 마디 우표를 그린다", (c) => {
    const { container } = render(<Pet character={c} links={sampleLinks(3)} moodColor="red" />);
    expect(mark(container, MARK.head).length).toBeGreaterThan(0);
    expect(container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.pattern)}`)).toHaveLength(3);
  });

  it.each(CHARACTERS)("AC-2 %s도 마디 배치가 같고 발이 같은 바닥에 선다", (c) => {
    const { container } = render(<Pet character={c} links={sampleLinks(4)} moodColor="red" />);
    const stamps = [...container.querySelectorAll(`[data-layer=fill] ${partSelector(PART.pattern)}`)];
    expect(stamps.map((g) => g.getAttribute("transform"))).toEqual(linkLayout(4).map(({ x }) => `translate(${x} 0)`));
    const drop = container.querySelector("[data-layer=fill]")!.getAttribute("transform");
    expect(drop).toMatch(/^translate\(0 \d+\)$/);
  });

  it("AC-5 기뻐하는 몸짓이 있고 슬픈 몸짓 규칙이 없다", () => {
    const css = readFileSync("src/entities/pet/Pet.module.css", "utf8");
    expect(css).not.toMatch(/\.sad\b/);
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" mood="happy" />);
    expect(container.firstElementChild!.getAttribute("class")).toMatch(/happy/);
  });
});

describe("FR-REWARD-01 FR-DOG-01 후미 몸은 한 몸 허리에 마디마다 M 우표다", () => {
  const fill = (c: HTMLElement) => c.querySelector("[data-layer=fill]")!;

  it("AC-4 허리는 엉덩이와 가슴 윤곽(y 57~85)에 맞춘 한 몸이고, 외곽선 층도 같은 윤곽이다", () => {
    const { container } = render(<Pet links={sampleLinks(4)} moodColor="red" />);
    const waists = [...container.querySelectorAll(partSelector(PART.waist))].map((p) => p.getAttribute("d"));
    expect(waists).toEqual([waistPath(waistJoints(4), 57, 85), waistPath(waistJoints(4), 57, 85)]);
  });

  it("AC-4 이음매마다 갈색 30%, 굵기 1.6 주름선이 있다(뒷몸과 앞몸 이음 포함)", () => {
    const { container } = render(<Pet links={sampleLinks(4)} moodColor="red" />);
    const seams = [...fill(container).querySelectorAll(partSelector(PART.seam))];
    expect(seams).toHaveLength(5);
    for (const l of seams) expect([l.getAttribute("stroke")?.toUpperCase(), l.getAttribute("stroke-opacity"), l.getAttribute("stroke-width")]).toEqual(["#3A1D0E", "0.3", "1.6"]);
  });

  it("AC-4 마디 가운데에 35×21.6 M 우표가 붙고, 선물 마디는 크래프트색 선물 우표, 기록 마디는 그날 기분 우표다", () => {
    const links = sampleLinks(6);
    const { container } = render(<Pet links={links} moodColor="red" />);
    const stamps = [...fill(container).querySelectorAll(`${partSelector(PART.pattern)} [data-stamp]`)];
    expect(stamps.map((g) => [g.getAttribute("data-stamp"), g.getAttribute("data-size")])).toEqual([
      ["gift", "M"],
      ["1", "M"],
      ["2", "M"],
      ["3", "M"],
      ["4", "M"],
      ["5", "M"],
    ]);
    const ground = stamps[0]!.querySelector("rect")!;
    expect(ground.getAttribute("fill")).toBe("var(--color-gift)");
    expect([ground.getAttribute("x"), ground.getAttribute("y"), ground.getAttribute("width"), ground.getAttribute("height")]).toEqual(["2.5", "60.2", "35", "21.6"]);
  });

  it("AC-2 AC-4 예전에 받은 선물 마디 두 개는 선물 우표 두 장과 그 사이 주름선으로 보인다", () => {
    const { container } = render(<Pet links={sampleLinks(3, { oldGifts: true })} moodColor="red" />);
    const kinds = [...fill(container).querySelectorAll(`${partSelector(PART.pattern)} [data-stamp]`)].map((g) => g.getAttribute("data-stamp"));
    expect(kinds).toEqual(["gift", "gift", "1"]);
    expect(fill(container).querySelectorAll(partSelector(PART.seam))).toHaveLength(4);
  });

  it("AC-4 우표 종류에 없는 집중 마디는 같은 틀에 집중 색과 지그재그로, 예전 특별 무늬는 받은 그대로 그린다", () => {
    const links = sampleLinks(9, { epicAt: 2 });
    const { container } = render(<Pet links={links} moodColor="red" />);
    const at = (k: number) => fill(container).querySelector(partSelector(PART.pattern, k))!;
    const focus = links.findIndex((l) => l.source === "focus_timer");
    expect(at(focus).querySelector("[data-stamp-frame=M] rect")!.getAttribute("fill")).toBe("var(--color-focus)");
    expect(at(focus).querySelector("[data-stamp]")).toBeNull();
    const epic = links.findIndex((l) => l.rarity === "epic");
    expect(at(epic).querySelector("[data-stamp-frame]")).toBeNull();
    expect(at(epic).children.length).toBeGreaterThan(0);
  });

  it("허리 띠 우표는 기분, 선물, 집중 마디 모두 흰 톱니(stamp-mark)다", () => {
    const links = sampleLinks(9);
    const { container } = render(<Pet links={links} moodColor="red" />);
    const frames = [...fill(container).querySelectorAll(`${partSelector(PART.pattern)} [data-stamp-frame]`)];
    // 에픽이 아닌 마디마다 우표 틀이 하나씩이고, 선물, 기록, 집중 마디가 모두 들어 있다
    expect(frames).toHaveLength(links.filter((l) => l.rarity !== "epic").length);
    expect(new Set(links.map((l) => l.source))).toEqual(new Set(["gift", "daily_entry", "focus_timer"]));
    expect(new Set(frames.map((g) => g.querySelector("[data-part='edge']")?.getAttribute("fill")))).toEqual(new Set(["var(--color-stamp-mark)"]));
  });

  it("AC-4 기록이 지워져 기분을 모르는 기록 마디도 무늬로 그날 기분 우표를 고른다", () => {
    const links = [{ id: "orphan", source: "daily_entry" as const, patternId: "hearts" as const, rarity: "common" as const }];
    const { container } = render(<Pet links={links} moodColor="red" />);
    expect(fill(container).querySelector(`${partSelector(PART.pattern)} [data-stamp]`)!.getAttribute("data-stamp")).toBe("5");
  });

  it.each(CHARACTERS)("AC-4 %s도 같은 몸 그리기를 쓴다(띠는 그 캐릭터의 엉덩이와 가슴 윤곽에 맞춘다)", (c) => {
    const { container } = render(<Pet character={c} links={sampleLinks(3)} moodColor="red" />);
    expect(fill(container).querySelectorAll(partSelector(PART.waist))).toHaveLength(1);
    expect(fill(container).querySelectorAll(`${partSelector(PART.pattern)} [data-stamp]`)).toHaveLength(3);
  });
});

describe("FR-DOG-03 후미 표정 아홉 가지", () => {
  const face = (c: HTMLElement) => c.querySelector("[data-layer=fill] [data-expression]");

  it("AC-1 표정마다 다른 얼굴을 그리고, 주지 않으면 기본 얼굴이다", () => {
    const drawn = EXPRESSIONS.map((expression) => {
      const { container, unmount } = render(<Pet links={sampleLinks(2)} moodColor="red" expression={expression} />);
      const el = face(container);
      expect(el?.getAttribute("data-expression")).toBe(expression);
      const html = el!.innerHTML;
      unmount();
      return html;
    });
    expect(new Set(drawn).size).toBe(EXPRESSIONS.length);
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" />);
    expect(face(container)?.getAttribute("data-expression")).toBe("base");
  });

  it("뜬 점 눈은 어떤 표정에서도 기본 얼굴의 눈보다 작지 않다", () => {
    const eyeRadii = (expression: (typeof EXPRESSIONS)[number]) => {
      const { container, unmount } = render(<Pet links={sampleLinks(2)} moodColor="red" expression={expression} />);
      const radii = [...face(container)!.querySelectorAll(`circle[fill="${INK}"]`)].map((c) => Number(c.getAttribute("r")));
      unmount();
      return radii;
    };
    const [base] = eyeRadii("base");
    for (const expression of EXPRESSIONS) {
      for (const r of eyeRadii(expression)) expect(r, expression).toBeGreaterThanOrEqual(base!);
    }
    expect(eyeRadii("hard")).toHaveLength(2);
    expect(eyeRadii("meh")).toHaveLength(2);
  });

  it("AC-2 후미 왼쪽 수염 두 가닥은 머리 윤곽 안쪽에서 시작한다", () => {
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" />);
    const head = container.querySelector('[data-layer="fill"] [data-mark="head"]')!;
    const whiskers = [...head.parentElement!.querySelectorAll("path")].find((p) => p.getAttribute("stroke-width") === "1.3")!;
    // 머리 왼쪽 끝은 x -33이다. 왼쪽 수염 두 가닥이 그보다 안쪽에서 시작한다
    const starts = [...whiskers.getAttribute("d")!.matchAll(/M(-?\d+(?:\.\d+)?) /g)].map((m) => Number(m[1])).filter((x) => x < 0);
    expect(starts).toHaveLength(2);
    for (const x of starts) expect(x).toBeGreaterThan(-33);
  });

  it("AC-3 얼굴만 그린 후미는 왼쪽과 오른쪽 수염 시작점이 머리 가운데에서 같은 거리다", () => {
    const { Face } = CHARACTER_ART.fumi;
    const { container } = render(
      <svg>
        <Face />
      </svg>,
    );
    const whiskers = [...container.querySelectorAll("path")].find((p) => p.getAttribute("stroke-width") === "1.3")!;
    const starts = [...whiskers.getAttribute("d")!.matchAll(/M(-?\d+(?:\.\d+)?) /g)].map((m) => Number(m[1]));
    expect(new Set(starts.filter((x) => x < 0))).toEqual(new Set([-34]));
    expect(new Set(starts.filter((x) => x > 0))).toEqual(new Set([34]));
  });

  it("AC-1 얼굴은 채움 층에만 있고 외곽선 층에는 없다", () => {
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" expression="sleep" />);
    expect(container.querySelectorAll("[data-expression]")).toHaveLength(1);
  });

  it.each(CHARACTERS.filter((c) => c !== "fumi"))("친구 %s는 표정을 받아도 기본 얼굴 그대로다", (character) => {
    const { container } = render(<Pet links={sampleLinks(2)} moodColor="red" character={character} expression="great" />);
    expect(face(container)).toBeNull();
  });

  it("AC-3 새 얼굴은 motion.duration.face(120ms) 동안 나타나고, 동작 줄이기면 애니메이션이 꺼져 바로 바뀐다", () => {
    const css = readFileSync("src/entities/pet/Pet.module.css", "utf8");
    expect(css).toMatch(/\.face \{\s*animation: face-in var\(--motion-duration-face\)/);
    const tokens = readFileSync("../../packages/tokens/generated/tokens.css", "utf8");
    expect(tokens).toMatch(/--motion-duration-face: 0\.12s;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.pet,\s*\.pet \* \{\s*animation: none !important;/);
  });
});

describe("화면 밖 몸짓 멈춤", () => {
  it("AC-4 그림이 화면 밖으로 나가면 몸짓을 멈추고, 돌아오면 다시 움직인다", () => {
    let notify: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void) {
          notify = cb;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const { container, unmount } = render(<Pet links={sampleLinks(3)} moodColor="red" />);
    const svg = container.querySelector("svg")!;
    act(() => notify([{ isIntersecting: false }]));
    expect(svg.hasAttribute("data-offscreen")).toBe(true);
    act(() => notify([{ isIntersecting: true }]));
    expect(svg.hasAttribute("data-offscreen")).toBe(false);
    unmount();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("AC-4 멈춤 표시가 붙으면 그림 안의 모든 몸짓이 멈춘다", () => {
    const css = readFileSync("src/entities/pet/Pet.module.css", "utf8");
    expect(css).toMatch(/\.pet\[data-offscreen\],\s*\.pet\[data-offscreen\] \*\s*\{\s*animation-play-state: paused !important;/);
  });
});

describe("손 선", () => {
  /** svg 안의 손 선 필터 값과, 그 필터를 쓰는 묶음이 같은 svg 안에 있는지 */
  const handLines = (root: ParentNode) =>
    [...root.querySelectorAll("svg")].flatMap((svg) =>
      [...svg.querySelectorAll(":scope > defs > filter")].map((filter) => ({
        id: filter.id,
        used: svg.querySelector(`[filter="url(#${filter.id})"]`) !== null,
        baseFrequency: Number(filter.querySelector("feTurbulence")!.getAttribute("baseFrequency")),
        numOctaves: Number(filter.querySelector("feTurbulence")!.getAttribute("numOctaves")),
        seed: Number(filter.querySelector("feTurbulence")!.getAttribute("seed")),
        scale: Number(filter.querySelector("feDisplacementMap")!.getAttribute("scale")),
      })),
    );

  it("AC-1 얼굴만 그린 후미도 오늘 무대 후미와 같은 흔들림으로 그린다", () => {
    const { container } = render(
      <>
        <Pet links={sampleLinks(2)} moodColor="red" />
        <CharacterFace character="fumi" size={72} />
      </>,
    );
    const lines = handLines(container);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.used).toBe(true);
      expect(line).toMatchObject({ baseFrequency: 0.05, numOctaves: 2, seed: 3, scale: 2.2 });
    }
    // 얼굴 그림은 모두 손 선 묶음 안에 있다
    const face = container.querySelectorAll("svg")[1]!;
    expect(face.querySelectorAll("[data-hand-line] path").length).toBeGreaterThan(0);
    expect([...face.querySelectorAll("path")].filter((p) => !p.closest("[data-hand-line]"))).toHaveLength(0);
  });

  it("AC-3 한 화면에 그림이 여럿이어도 필터 id가 겹치지 않는다", () => {
    const { container } = render(
      <>
        <Pet links={sampleLinks(2)} moodColor="red" />
        <CharacterFace character="fumi" size={72} />
        <CharacterFace character="fumi" size={40} expression="great" />
      </>,
    );
    const ids = handLines(container).map((l) => l.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });
});
