import { FRAME } from "./frame";

export type LinkSource = "gift" | "daily_entry" | "focus_timer";

/**
 * 몸길이(bodyLen)를 마디 n개에 앞에서부터 채운다. 자라는 중이면 마지막 마디들이 덜 찬 폭을 갖는다.
 * 줄어드는 중에 몸길이가 마디 합보다 길면 남는 길이는 마지막 마디가 받는다.
 */
export function linkWidths(n: number, bodyLen: number): number[] {
  const widths: number[] = [];
  let rest = bodyLen;
  for (let i = 0; i < n; i++) {
    const w = i === n - 1 ? Math.max(0, rest) : Math.min(FRAME.linkW, Math.max(0, rest));
    widths.push(w);
    rest -= w;
  }
  return widths;
}

/** 다 자란 허리에서 k번째 마디의 왼쪽 x. k는 실수도 받는다(0.5면 첫 마디 가운데) */
export const linkX = (k: number): number => FRAME.rearW + k * FRAME.linkW;

/** 다 자란 허리에서 k번째 마디의 가운데 x */
export const linkCenterX = (k: number): number => linkX(k + 0.5);

/** 마디마다 왼쪽 x와 폭 */
export function linkLayout(n: number, bodyLen: number = n * FRAME.linkW): { x: number; w: number }[] {
  let x = FRAME.rearW;
  return linkWidths(n, bodyLen).map((w) => {
    const at = { x, w };
    x += w;
    return at;
  });
}

/** 앞몸이 놓이는 x. 집중 타이머의 임시 마디만큼 더 밀린다. */
export const frontX = (bodyLen: number, tempLinks = 0): number => FRAME.rearW + bodyLen + tempLinks * FRAME.linkW;

export const petWidth = (bodyLen: number, tempLinks = 0): number => frontX(bodyLen, tempLinks) + FRAME.frontW;

/** i번째와 그 앞 마디가 둘 다 선물이면 이음선 없이 한 덩이로 잇는다. */
export const giftJoint = (sources: readonly LinkSource[], i: number): boolean =>
  i > 0 && sources[i - 1] === "gift" && sources[i] === "gift";

/** 이음선을 그을 마디 번호(그 마디의 왼쪽 경계) */
export function seamIndices(sources: readonly LinkSource[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < sources.length; i++) if (!giftJoint(sources, i)) out.push(i);
  return out;
}

/** 마디를 골랐을 때 강조할 범위. 선물 마디는 이어진 선물 덩이 전체다. */
export function selectionSpan(sources: readonly LinkSource[], i: number): { from: number; to: number } {
  let from = i;
  let to = i;
  if (sources[i] === "gift") {
    while (giftJoint(sources, from)) from--;
    while (giftJoint(sources, to + 1)) to++;
  }
  return { from, to };
}

/** 이음선을 숨기는 폭. 아주 좁은 마디에서는 선이 겹쳐 보인다 */
export const SEAM_MIN_W = 6;
/** 무늬를 숨기는 폭 */
export const PATTERN_MIN_W = 8;
