import { petWidth, FRAME, frontX, linkLayout, PATTERN_MIN_W, pinchedJoints, waistJoints, waistPath } from "@fumineko/pet-geometry";
import { PART, partSelector } from "./parts";

/**
 * 자라는 동안 프레임마다 React를 다시 그리지 않고 SVG 속성만 고친다(ADR 0006).
 * 값은 모두 `@fumineko/pet-geometry`가 계산하고, 여기서는 data 속성으로 찾은 요소에 옮겨 적기만 한다.
 * waist는 캐릭터 허리 띠의 위아래 y다.
 */
export function applyLayout(svg: SVGSVGElement, n: number, bodyLen: number, tempLinks: number, waist: readonly [number, number]): void {
  const W = petWidth(bodyLen, tempLinks);
  svg.setAttribute("width", W.toFixed(1));
  svg.setAttribute("viewBox", `0 0 ${W.toFixed(1)} ${FRAME.height}`);
  const at = linkLayout(n, bodyLen);
  const joints = waistJoints(n, bodyLen);
  const set = (sel: string, fn: (el: SVGElement, k: number) => void) =>
    svg.querySelectorAll<SVGElement>(sel).forEach((el) => fn(el, Number(el.dataset.k)));

  const d = waistPath(joints, ...waist);
  set(partSelector(PART.waist), (el) => el.setAttribute("d", d));
  const shown = pinchedJoints(joints);
  set(partSelector(PART.seam), (el, k) => {
    const x = joints[k] ?? 0;
    el.setAttribute("x1", x.toFixed(1));
    el.setAttribute("x2", x.toFixed(1));
    el.style.opacity = shown[k] ? "1" : "0";
  });
  set(partSelector(PART.pattern), (el, k) => {
    const { x = 0, w = 0 } = at[k] ?? {};
    el.setAttribute("transform", `translate(${x.toFixed(1)} 0) scale(${(w / FRAME.linkW).toFixed(3)} 1)`);
    el.style.opacity = w > PATTERN_MIN_W ? "1" : "0";
  });
  const fx = frontX(bodyLen, tempLinks).toFixed(1);
  set(partSelector(PART.front), (el) => el.setAttribute("transform", `translate(${fx} 0)`));
}

