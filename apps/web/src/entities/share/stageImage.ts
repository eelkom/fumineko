import { primaryFontFamily } from "./drawNoteCard";
import { svgImage } from "./cardCanvas";

/** 무대 안 SVG 조각 하나: 무대 왼위에서 잰 자리(돌리기 전), 돌린 각도와 그 중심 */
interface Piece {
  svg: SVGSVGElement;
  box: { x: number; y: number; width: number; height: number };
  turn: number;
  origin: { x: number; y: number };
  z: number;
}

/** SVG 안 글 한 줄: 무대 왼위에서 잰 가운데, 화면에서 보이는 글자 크기와 굵기, 색, 글꼴 */
interface Label {
  text: string;
  cx: number;
  cy: number;
  size: number;
  weight: string;
  color: string;
  family: string;
}

/**
 * 화면처럼 숨겨 그린 무대(HTML 상자 안에 놓인 SVG 조각들)를 캔버스 한 장으로 옮긴다. 조각마다 화면 자리 그대로 이미지로 옮겨 붙이고,
 * 겹치는 차례는 조각을 감싼 상자의 z-index를 따른다. CSS로 돌린 조각(기지개 자세)은 돌린 채 붙인다.
 * 이미지 안에서는 웹 글꼴을 쓰지 못하므로 SVG 안 글(문패)은 빼고 같은 글꼴로 캔버스에 다시 쓴다. 무대 상자가 비었으면 undefined
 */
export async function stageImage(root: HTMLElement | null, scale: number): Promise<HTMLCanvasElement | undefined> {
  if (!root) return undefined;
  const frame = root.getBoundingClientRect();
  if (frame.width === 0 || frame.height === 0) return undefined;
  const pieces = outermostSvgs(root).flatMap((svg) => {
    const piece = measure(svg, frame, root);
    return piece ? [piece] : [];
  });
  pieces.sort((a, b) => a.z - b.z);
  const labels = pieces.flatMap((p) => [...p.svg.querySelectorAll("text")].flatMap((text) => labelOf(text, frame)));
  const images = await Promise.all(pieces.map((p) => svgImage(p.svg, { size: { width: p.box.width, height: p.box.height }, dropText: true })));
  await Promise.all(labels.map((l) => document.fonts?.load(`${l.weight} ${l.size}px ${primaryFontFamily(l.family)}`, l.text).catch(() => undefined)));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(frame.width * scale);
  canvas.height = Math.round(frame.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.scale(scale, scale);
  pieces.forEach((p, i) => {
    const image = images[i];
    if (!image) return;
    ctx.save();
    if (p.turn) {
      ctx.translate(p.origin.x, p.origin.y);
      ctx.rotate((p.turn * Math.PI) / 180);
      ctx.translate(-p.origin.x, -p.origin.y);
    }
    ctx.drawImage(image, p.box.x, p.box.y, p.box.width, p.box.height);
    ctx.restore();
  });
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const l of labels) {
    ctx.font = `${l.weight} ${l.size}px ${l.family}`;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, l.cx, l.cy);
  }
  return canvas;
}

/** 다른 SVG 안에 들지 않은 SVG들(화면 차례대로) */
const outermostSvgs = (root: HTMLElement): SVGSVGElement[] => [...root.querySelectorAll("svg")].filter((svg) => !svg.parentElement?.closest("svg"));

/** 조각 하나의 자리. 돌리기 전 자리를 재려고 잠깐 돌리기를 끈다. 숨었거나 크기가 없으면 null */
function measure(svg: SVGSVGElement, frame: DOMRect, root: HTMLElement): Piece | null {
  const style = getComputedStyle(svg);
  if (style.display === "none" || style.visibility === "hidden" || hiddenBetween(svg, root)) return null;
  const turn = parseFloat(style.rotate) || 0;
  const before = svg.style.rotate;
  if (turn) svg.style.rotate = "none";
  const rect = svg.getBoundingClientRect();
  svg.style.rotate = before;
  if (rect.width === 0 || rect.height === 0) return null;
  const [ox = 0, oy = 0] = style.transformOrigin.split(" ").map(parseFloat);
  const x = rect.left - frame.left;
  const y = rect.top - frame.top;
  return { svg, box: { x, y, width: rect.width, height: rect.height }, turn, origin: { x: x + ox, y: y + oy }, z: stackOf(svg, root) };
}

/** 조각과 무대 사이 상자 가운데 투명도 0인 것이 있으면 화면에 보이지 않는 조각이다 */
function hiddenBetween(el: Element, root: HTMLElement): boolean {
  for (let node = el.parentElement; node && node !== root; node = node.parentElement) {
    if (getComputedStyle(node).opacity === "0") return true;
  }
  return false;
}

/** 조각을 감싼 상자 가운데 가장 가까운 z-index. 없으면 0 */
function stackOf(el: Element, root: HTMLElement): number {
  for (let node: Element | null = el; node && node !== root; node = node.parentElement) {
    const z = parseInt(getComputedStyle(node).zIndex, 10);
    if (!Number.isNaN(z)) return z;
  }
  return 0;
}

/** SVG 안 글 한 줄의 화면 자리와 모양. 줄인 SVG 안 글은 줄인 만큼 작게 쓴다 */
function labelOf(text: SVGTextElement, frame: DOMRect): Label[] {
  const content = text.textContent?.trim();
  const rect = text.getBoundingClientRect();
  if (!content || rect.width === 0) return [];
  const style = getComputedStyle(text);
  const shrink = typeof text.getScreenCTM === "function" ? (text.getScreenCTM()?.a ?? 1) : 1;
  return [
    {
      text: content,
      cx: rect.left - frame.left + rect.width / 2,
      cy: rect.top - frame.top + rect.height / 2,
      size: (parseFloat(style.fontSize) || 10) * shrink,
      weight: style.fontWeight,
      color: style.fill,
      family: style.fontFamily,
    },
  ];
}
