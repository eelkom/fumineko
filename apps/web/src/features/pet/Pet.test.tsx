import { FRAME, frontX, linkLayout, seamIndices } from "@nobinobi/pet-geometry";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Pet } from "./Pet";
import { sampleLinks } from "./fixtures";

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
});
