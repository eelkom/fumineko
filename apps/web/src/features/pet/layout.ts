import { petWidth, FRAME, frontX, linkLayout, PATTERN_MIN_W, SEAM_MIN_W } from "@nobinobi/pet-geometry";
import { PART, partSelector } from "./parts";

/**
 * 자라는 동안 프레임마다 React를 다시 그리지 않고 SVG 속성만 고친다(ADR 0006).
 * 값은 모두 `@nobinobi/pet-geometry`가 계산하고, 여기서는 data 속성으로 찾은 요소에 옮겨 적기만 한다.
 */
export function applyLayout(svg: SVGSVGElement, n: number, bodyLen: number, tempLinks: number): void {
  const W = petWidth(bodyLen, tempLinks);
  svg.setAttribute("width", W.toFixed(1));
  svg.setAttribute("viewBox", `0 0 ${W.toFixed(1)} ${FRAME.height}`);
  const at = linkLayout(n, bodyLen);
  const set = (sel: string, fn: (el: SVGElement, k: number) => void) =>
    svg.querySelectorAll<SVGElement>(sel).forEach((el) => fn(el, Number(el.dataset.k)));

  set(partSelector(PART.link), (el, k) => {
    const { x = 0, w = 0 } = at[k] ?? {};
    el.setAttribute("x", (x - FRAME.linkOverlap).toFixed(1));
    el.setAttribute("width", w < 0.5 ? "0" : (w + FRAME.linkOverlap * 2).toFixed(1));
  });
  set(partSelector(PART.seam), (el, k) => {
    const { x = 0, w = 0 } = at[k] ?? {};
    el.setAttribute("x1", x.toFixed(1));
    el.setAttribute("x2", x.toFixed(1));
    el.style.opacity = w > SEAM_MIN_W ? "1" : "0";
  });
  set(partSelector(PART.pattern), (el, k) => {
    const { x = 0, w = 0 } = at[k] ?? {};
    el.setAttribute("transform", `translate(${x.toFixed(1)} 0) scale(${(w / FRAME.linkW).toFixed(3)} 1)`);
    el.style.opacity = w > PATTERN_MIN_W ? "1" : "0";
  });
  const fx = frontX(bodyLen, tempLinks).toFixed(1);
  set(partSelector(PART.front), (el) => el.setAttribute("transform", `translate(${fx} 0)`));
}
