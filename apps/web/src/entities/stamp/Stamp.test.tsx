import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BODY_EDGE, STAMP_DASH, Stamp, SvgStamp, SvgStampFrame, type StampKind, type StampSize } from "./Stamp";

afterEach(cleanup);

const KINDS: StampKind[] = [1, 2, 3, 4, 5, "rest", "gift"];
const SIZES: StampSize[] = ["L", "M", "S"];

function stampOf(kind: StampKind, size: StampSize) {
  const { container } = render(<Stamp kind={kind} size={size} />);
  const el = container.querySelector<HTMLElement>("[data-stamp]");
  if (!el) throw new Error("우표가 없다");
  return el;
}

describe("우표(Stamp)", () => {
  it("AC-1 점선 굵기는 L 3, M 2, S 1이다", () => {
    expect(STAMP_DASH).toEqual({ L: 3, M: 2, S: 1 });
  });

  it.each(KINDS.flatMap((kind) => SIZES.map((size) => [kind, size] as const)))("AC-1 %s 우표 %s는 크기의 점선 굵기를 쓰고 S만 무늬가 없다", (kind, size) => {
    const el = stampOf(kind, size);
    expect(el.dataset.size).toBe(size);
    expect(el.style.getPropertyValue("--stamp-dash")).toBe(`${STAMP_DASH[size]}px`);
    expect(el.querySelector("svg") !== null).toBe(size !== "S");
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });

  it("AC-1 바탕은 기분 색, 쉼 우표색, 선물 크래프트색 토큰이다", () => {
    expect(stampOf(3, "M").style.getPropertyValue("--stamp-ground")).toBe("var(--color-mood-3)");
    expect(stampOf("rest", "M").style.getPropertyValue("--stamp-ground")).toBe("var(--color-rest-stamp)");
    expect(stampOf("gift", "M").style.getPropertyValue("--stamp-ground")).toBe("var(--color-gift)");
  });

  it("AC-4 쉼 우표는 흰 달 면, 선물 우표는 흰 선 리본이다", () => {
    const moon = stampOf("rest", "L").querySelector("svg");
    expect(moon?.getAttribute("fill")).toBe("var(--color-stamp-mark)");
    expect(moon?.querySelectorAll("path")).toHaveLength(1);
    const bow = stampOf("gift", "L").querySelector("svg path");
    expect(bow?.getAttribute("stroke")).toBe("var(--color-stamp-mark)");
    expect(bow?.getAttribute("fill")).toBe("none");
  });

  it.each(KINDS)("종이 위 %s 우표의 톱니는 놓인 종이색(상자가 준 --stamp-paper, 없으면 화면 바탕 bg)이고 무늬는 흰색이다", (kind) => {
    const el = stampOf(kind, "L");
    expect(el.style.getPropertyValue("--stamp-edge")).toBe("var(--stamp-paper, var(--color-bg))");
    expect(el.querySelector("svg")?.getAttribute("fill")).toBe("var(--color-stamp-mark)");
  });

  it("무늬 자리는 기본이 가운데이고 쓰는 곳이 아래나 오른쪽으로 옮긴다", () => {
    expect(stampOf(4, "M").querySelector("svg")?.dataset.at).toBe("center");
    const { container } = render(<Stamp kind={4} size="M" markAt="bottom" />);
    expect(container.querySelector<SVGElement>("svg")?.dataset.at).toBe("bottom");
  });

  it("날짜 숫자처럼 얹는 것을 함께 그린다", () => {
    const { container } = render(
      <Stamp kind={4} size="M">
        <b>30</b>
      </Stamp>,
    );
    expect(container.querySelector("[data-stamp] b")?.textContent).toBe("30");
  });
});

describe("빈 우표 틀(Stamp kind=empty)", () => {
  it.each(SIZES)("빈 틀 %s는 바탕이 흰색이고 가장자리 톱니가 틀 색, 안쪽 점선 네모가 옅은 틀 점선 색이며 무늬가 없다", (size) => {
    const { container } = render(<Stamp kind="empty" size={size} />);
    const el = container.querySelector<HTMLElement>("[data-stamp]")!;
    expect(el.dataset.stamp).toBe("empty");
    expect(el.style.getPropertyValue("--stamp-ground")).toBe("var(--color-stamp-empty-ground)");
    expect(el.style.getPropertyValue("--stamp-edge")).toBe("var(--color-stamp-empty-edge)");
    expect(el.style.getPropertyValue("--stamp-inner")).toBe("var(--color-stamp-empty-dash)");
    expect(el.style.getPropertyValue("--stamp-dash")).toBe(`${STAMP_DASH[size]}px`);
    expect(el.querySelector("svg")).toBeNull();
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });

  it("빈 틀에도 날짜 숫자를 얹는다", () => {
    const { container } = render(
      <Stamp kind="empty" size="M">
        <b>29</b>
      </Stamp>,
    );
    expect(container.querySelector("[data-stamp=empty] b")?.textContent).toBe("29");
  });
});

describe("SVG 그림 안의 우표(SvgStamp)", () => {
  const svgStamp = (kind: StampKind, size: StampSize) => {
    const { container } = render(
      <svg>
        <SvgStamp kind={kind} size={size} x={2.5} y={60.2} width={35} height={21.6} />
      </svg>,
    );
    const el = container.querySelector<SVGGElement>("[data-stamp]");
    if (!el) throw new Error("우표가 없다");
    return el;
  };

  it.each(KINDS)("%s 우표는 Stamp와 같은 바탕 토큰이고, 안쪽에 종이색 사각 점선(굵기·대시·간격이 같다)이 돈다", (kind) => {
    const el = svgStamp(kind, "M");
    const [ground, dash] = [...el.querySelectorAll("rect")];
    expect(ground?.getAttribute("fill")).toBe(kind === "gift" ? "var(--color-gift)" : kind === "rest" ? "var(--color-rest-stamp)" : `var(--color-mood-${kind})`);
    expect([ground?.getAttribute("width"), ground?.getAttribute("height")]).toEqual(["35", "21.6"]);
    expect([dash?.getAttribute("stroke"), dash?.getAttribute("stroke-width"), dash?.getAttribute("stroke-dasharray")]).toEqual(["var(--stamp-paper, var(--color-bg))", "2", "2 2"]);
  });

  it("후미 허리 띠처럼 톱니 색을 주면 그 색(흰 BODY_EDGE)으로 그린다", () => {
    const { container } = render(
      <svg>
        <SvgStamp kind={2} size="M" x={0} y={0} width={35} height={21.6} edge={BODY_EDGE} />
        <SvgStampFrame ground="var(--color-focus)" size="S" x={0} y={0} width={8} height={10} />
      </svg>,
    );
    const [body, band] = [...container.querySelectorAll("[data-stamp-frame]")].map((g) => g.querySelectorAll("rect")[1]?.getAttribute("stroke"));
    expect([body, band]).toEqual(["var(--color-stamp-mark)", "var(--stamp-paper, var(--color-bg))"]);
  });

  it("무늬는 Stamp와 같은 40×26 틀을 우표 폭의 112%로 가운데에 두고, S는 무늬가 없다", () => {
    const mark = svgStamp(5, "M").querySelector("svg")!;
    expect(mark.getAttribute("viewBox")).toBe("0 0 40 26");
    expect(Number(mark.getAttribute("width"))).toBeCloseTo(35 * 1.12);
    expect(Number(mark.getAttribute("x")) + Number(mark.getAttribute("width")) / 2).toBeCloseTo(2.5 + 35 / 2);
    expect(Number(mark.getAttribute("y")) + Number(mark.getAttribute("height")) / 2).toBeCloseTo(60.2 + 21.6 / 2);
    expect(svgStamp(5, "S").querySelector("svg")).toBeNull();
  });
});
