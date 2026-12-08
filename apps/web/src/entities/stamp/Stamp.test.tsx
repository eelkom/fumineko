import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BODY_EDGE, EMPTY_FRAME, EMPTY_FRAME_SCALE, STAMP_DASH, Stamp, SvgStamp, SvgStampFrame, emptyFramePath, stampEdgeDashes, type StampKind, type StampSize } from "./Stamp";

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

  it("톱니 AC-1 AC-2 네 변의 그라디언트는 모서리 반 대시와 가운데 간격인 한 주기를 round로 반복해 변 길이에 정수 개가 꼭 맞는다", () => {
    // jsdom은 CSS 모듈을 적용하지 않아 규칙 원문으로 본다
    const css = readFileSync(join(__dirname, "Stamp.module.css"), "utf8");
    const rule = css.slice(css.indexOf(".stamp {")).split("}")[0]!;
    const tile = "var(--stamp-edge) 25%, transparent 25% 75%, var(--stamp-edge) 75%";
    expect(rule).toContain(`linear-gradient(90deg, ${tile}) left top / calc(var(--stamp-dash) * 2) var(--stamp-dash) round no-repeat`);
    expect(rule).toContain(`linear-gradient(90deg, ${tile}) left bottom / calc(var(--stamp-dash) * 2) var(--stamp-dash) round no-repeat`);
    expect(rule).toContain(`linear-gradient(180deg, ${tile}) left top / var(--stamp-dash) calc(var(--stamp-dash) * 2) no-repeat round`);
    expect(rule).toContain(`linear-gradient(180deg, ${tile}) right top / var(--stamp-dash) calc(var(--stamp-dash) * 2) no-repeat round`);
    expect(rule).not.toMatch(/repeat-[xy]/);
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
  const frameOf = (size: StampSize) => {
    const { container } = render(<Stamp kind="empty" size={size} />);
    const el = container.querySelector<HTMLElement>("[data-stamp]")!;
    const svg = el.querySelector("svg")!;
    return { el, svg, plate: svg.querySelector("path")!, inner: svg.querySelector("rect")! };
  };
  /** 판 테두리 꼭짓점 */
  const pointsOf = (d: string) =>
    d
      .replace(/[MZ]/g, "")
      .split("L")
      .map((p) => p.split(" ").map(Number) as [number, number]);

  it("AC-2 빈 틀 M은 Figma 다가올 날 우표 틀(157:13128) 크기에 톱니 깊이 1.5, 너비 1.98이다", () => {
    expect(EMPTY_FRAME).toEqual({ width: 23.56, height: 28.27, notch: 1.5, tooth: 1.98, edgeWidth: 0.94, inset: 3.58, innerWidth: 0.75, innerDash: 1.5 });
    expect(EMPTY_FRAME_SCALE).toEqual({ L: 1.5, M: 1, S: 0.5 });
  });

  it("AC-2 빈 틀 M은 흰 우표 판을 톱니 외곽선(틀 색, 굵기 0.94)이 두르고 톱니가 가로 다섯, 세로 여섯이다", () => {
    const { el, svg, plate } = frameOf("M");
    expect(el.dataset.stamp).toBe("empty");
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("viewBox")).toBe("0 0 23.56 28.27");
    expect(svg.getAttribute("preserveAspectRatio")).toBe("none");
    expect(plate.getAttribute("fill")).toBe("var(--color-stamp-empty-ground)");
    expect(plate.getAttribute("stroke")).toBe("var(--color-stamp-empty-edge)");
    expect(plate.getAttribute("stroke-width")).toBe("0.94");
    expect(plate.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    const pts = pointsOf(plate.getAttribute("d")!);
    // 톱니 끝은 판 바깥 끝(0이나 폭, 높이)에 닿는다. 톱니 하나에 끝점이 둘이다
    expect(pts.filter(([, y]) => y === 0)).toHaveLength(10);
    expect(pts.filter(([, y]) => y === 28.27)).toHaveLength(10);
    expect(pts.filter(([x]) => x === 0)).toHaveLength(12);
    expect(pts.filter(([x]) => x === 23.56)).toHaveLength(12);
    // 톱니 사이 판 가장자리는 1.5 안쪽이다
    expect(pts[0]).toEqual([1.5, 1.5]);
    expect(
      pts
        .filter(([, y]) => y === 0)
        .map(([x]) => x)
        .slice(0, 2),
    ).toEqual([2.87, 4.85]);
  });

  it("AC-2 톱니는 양 끝 여백을 같게 둔다", () => {
    const top = pointsOf(emptyFramePath(23.56, 28.27, 1.5, 1.98))
      .filter(([, y]) => y === 0)
      .map(([x]) => x);
    expect(top[0]! - 1.5).toBeCloseTo(23.56 - 1.5 - top.at(-1)!, 3);
  });

  it("AC-3 안쪽 점선 네모는 가장자리에서 3.58 안쪽, 옅은 점선 색 굵기 0.75, 대시와 간격 1.5다", () => {
    const { inner } = frameOf("M");
    expect([inner.getAttribute("x"), inner.getAttribute("y")]).toEqual(["3.58", "3.58"]);
    expect(Number(inner.getAttribute("width"))).toBeCloseTo(16.4, 3);
    expect(Number(inner.getAttribute("height"))).toBeCloseTo(21.11, 3);
    expect(inner.getAttribute("fill")).toBe("none");
    expect(inner.getAttribute("stroke")).toBe("var(--color-stamp-empty-dash)");
    expect(inner.getAttribute("stroke-width")).toBe("0.75");
    expect(inner.getAttribute("stroke-dasharray")).toBe("1.5 1.5");
    expect(inner.getAttribute("vector-effect")).toBe("non-scaling-stroke");
  });

  it.each([
    ["L", "0 0 35.34 42.405", 1.41, 5.37, 1.125, "2.25 2.25"],
    ["S", "0 0 11.78 14.135", 0.47, 1.79, 0.375, "0.75 0.75"],
  ] as const)("AC-4 빈 틀 %s는 M의 값을 크기 비율로 키우거나 줄인다", (size, viewBox, edge, inset, inner, dash) => {
    const { svg, plate, inner: rect } = frameOf(size);
    expect(svg.getAttribute("viewBox")).toBe(viewBox);
    expect(Number(plate.getAttribute("stroke-width"))).toBeCloseTo(edge, 5);
    expect(Number(rect.getAttribute("x"))).toBeCloseTo(inset, 5);
    expect(Number(rect.getAttribute("stroke-width"))).toBeCloseTo(inner, 5);
    expect(rect.getAttribute("stroke-dasharray")).toBe(dash);
  });

  it("AC-4 빈 틀에도 날짜 숫자를 얹고, 색 면과 무늬, 점선 변수는 없다", () => {
    const { container } = render(
      <Stamp kind="empty" size="M">
        <b>29</b>
      </Stamp>,
    );
    const el = container.querySelector<HTMLElement>("[data-stamp=empty]")!;
    expect(el.querySelector("b")?.textContent).toBe("29");
    expect(el.querySelectorAll("svg")).toHaveLength(1);
    expect(el.style.getPropertyValue("--stamp-ground")).toBe("");
    expect(el.style.getPropertyValue("--stamp-dash")).toBe("");
  });

  // jsdom은 CSS 모듈을 적용하지 않아 겹침 순서와 잘림은 규칙 원문으로 본다. 실제 모양은 PR 스크린샷이 보인다
  it("AC-4 빈 틀 그림은 날짜 숫자 아래에 깔리고, 색 면 그라디언트를 끄며, 톱니 끝 외곽선을 자르지 않는다", () => {
    const css = readFileSync(join(__dirname, "Stamp.module.css"), "utf8");
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split("}")[0]!;
    expect(rule('.stamp[data-stamp="empty"]')).toMatch(/isolation: isolate;[\s\S]*overflow: visible;[\s\S]*background: none;/);
    expect(rule(".frame")).toMatch(/inset: 0;[\s\S]*z-index: -1;[\s\S]*overflow: visible;/);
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
    const ground = el.querySelector("rect");
    expect(ground?.getAttribute("fill")).toBe(kind === "gift" ? "var(--color-gift)" : kind === "rest" ? "var(--color-rest-stamp)" : `var(--color-mood-${kind})`);
    expect([ground?.getAttribute("width"), ground?.getAttribute("height")]).toEqual(["35", "21.6"]);
    expect(el.querySelector("[data-part='edge']")?.getAttribute("fill")).toBe("var(--stamp-paper, var(--color-bg))");
  });

  it.each(SIZES)("톱니 AC-3 %s 우표의 톱니는 우표 상자 자리로 옮긴 stampEdgeDashes 사각형들이다", (size) => {
    const d = STAMP_DASH[size];
    const path = svgStamp(3, size).querySelector("path[data-part='edge']")!.getAttribute("d")!;
    const rects = [...path.matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+z/g)].map((m) => m.slice(1).map(Number));
    const want = stampEdgeDashes(35, 21.6, d);
    expect(rects).toHaveLength(want.length);
    rects.forEach(([x, y, w, h], i) => {
      expect(x).toBeCloseTo(2.5 + want[i]!.x, 3);
      expect(y).toBeCloseTo(60.2 + want[i]!.y, 3);
      expect(w).toBeCloseTo(want[i]!.w, 3);
      expect(h).toBeCloseTo(want[i]!.h, 3);
    });
  });

  it("후미 허리 띠처럼 톱니 색을 주면 그 색(흰 BODY_EDGE)으로 그린다", () => {
    const { container } = render(
      <svg>
        <SvgStamp kind={2} size="M" x={0} y={0} width={35} height={21.6} edge={BODY_EDGE} />
        <SvgStampFrame ground="var(--color-focus)" size="S" x={0} y={0} width={8} height={10} />
      </svg>,
    );
    const [body, band] = [...container.querySelectorAll("[data-stamp-frame]")].map((g) => g.querySelector("[data-part='edge']")?.getAttribute("fill"));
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

describe("우표 톱니 대시(stampEdgeDashes)", () => {
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  /** 위, 아래, 왼쪽, 오른쪽 변 순서로 대시가 덮는 구간 */
  const sides = (width: number, height: number, dash: number) => {
    const rects = stampEdgeDashes(width, height, dash);
    const across = rects.filter((r) => r.h === dash && r.y === 0).length;
    const down = (rects.length - across * 2) / 2;
    const cut = [rects.slice(0, across), rects.slice(across, across * 2), rects.slice(across * 2, across * 2 + down), rects.slice(across * 2 + down)];
    return { rects, spans: cut.map((side, i) => side.map((r) => (i < 2 ? [round3(r.x), round3(r.x + r.w)] : [round3(r.y), round3(r.y + r.h)]))) };
  };

  it("톱니 AC-1 M 20×24는 Figma 안쪽 점선의 선 도형과 같다: 모서리 반 대시 1, 대시 2, 간격 2", () => {
    const { rects, spans } = sides(20, 24, 2);
    const across = [[0, 1], [3, 5], [7, 9], [11, 13], [15, 17], [19, 20]];
    const down = [[0, 1], [3, 5], [7, 9], [11, 13], [15, 17], [19, 21], [23, 24]];
    expect(spans).toEqual([across, across, down, down]);
    // 굵기는 대시와 같고 아래, 오른쪽 변은 안쪽 끝에 붙는다
    expect(rects.every((r) => (r.h === 2 && (r.y === 0 || r.y === 22)) || (r.w === 2 && (r.x === 0 || r.x === 18)))).toBe(true);
  });

  it("톱니 AC-2 L 58은 주기 6이 꼭 맞지 않아 Figma처럼 10주기 5.8로 늘여 대시 2.9, 모서리 반 대시 1.45다", () => {
    const { spans } = sides(58, 58, 3);
    expect(spans[0]).toEqual([[0, 1.45], ...Array.from({ length: 9 }, (_, k) => [round3(5.8 * (k + 1) - 1.45), round3(5.8 * (k + 1) + 1.45)]), [56.55, 58]]);
    expect(spans[2]).toEqual(spans[0]);
  });

  it("톱니 AC-2 어느 크기든 변마다 양 끝이 반 대시로 모서리에 닿고 대시 사이 간격이 고르다", () => {
    for (const [w, h, d] of [[35, 21.6, 2], [31, 37, 2], [44, 44, 3], [13, 9, 1], [1.5, 3, 2]] as const) {
      sides(w, h, d).spans.forEach((side, i) => {
        const length = side.at(-1)![1]!;
        expect(side[0]![0]).toBe(0);
        expect(length).toBeCloseTo(i < 2 ? w : h, 3);
        const gaps = side.slice(1).map((s, i) => round3(s[0]! - side[i]![1]!));
        for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 2);
        expect(side[0]![1]).toBeCloseTo(length - side.at(-1)![0]!, 3);
      });
    }
  });
});
