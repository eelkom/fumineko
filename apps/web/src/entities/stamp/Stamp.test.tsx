import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { STAMP_DASH, Stamp, type StampKind, type StampSize } from "./Stamp";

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
