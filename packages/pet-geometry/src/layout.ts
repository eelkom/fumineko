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

/**
 * 허리 이음매의 x. 뒷몸과 첫 마디 사이, 마디 사이, 마지막 마디와 앞몸 사이로 마디 수 + 1개다.
 * 자라는 중이면 덜 찬 마디의 이음매가 서로 가깝다.
 */
export const waistJoints = (n: number, bodyLen: number = n * FRAME.linkW): number[] => [
  ...linkLayout(n, bodyLen).map(({ x }) => x),
  FRAME.rearW + bodyLen,
];

/**
 * 허리 한 몸의 모양. 엉덩이와 가슴 속으로 조금씩 들어가 이음에 틈이 없고, 이음매마다 위아래 윤곽이 잘록하다.
 * pinch는 잘록함을 그리는 곡선의 조절점 깊이와 반폭이다.
 */
export const WAIST = { rearInset: 12, frontInset: 5, pinch: { depth: 3, half: 5 } } as const;

/**
 * 이음매마다 잘록함을 그리는지. 마지막으로 그린 잘록함에서 잘록함 폭만큼 떨어진 이음매만 그린다.
 * 주름선도 같은 이음매에만 그어 잘록함 없이 주름선만 뜨지 않게 한다.
 */
export function pinchedJoints(joints: readonly number[]): boolean[] {
  let last = -Infinity;
  return joints.map((x) => {
    if (x - last < WAIST.pinch.half * 2) return false;
    last = x;
    return true;
  });
}

/**
 * 허리 윤곽 경로. top·bottom은 엉덩이와 가슴 윤곽에 맞춘 띠의 위아래 y다.
 * 서로 잘록함 폭보다 가까운 이음매(자라기 시작한 마디)는 하나로 그려 곡선이 겹치지 않게 한다.
 */
export function waistPath(joints: readonly number[], top: number, bottom: number): string {
  const { depth, half } = WAIST.pinch;
  const kept = pinchedJoints(joints);
  const xs = joints.filter((_, i) => kept[i]);
  const first = joints[0] ?? FRAME.rearW;
  const left = first - WAIST.rearInset;
  const right = (joints.at(-1) ?? first) + WAIST.frontInset;
  const f = (v: number) => Number(v.toFixed(2));
  // 위 윤곽은 왼쪽에서 오른쪽으로, 아래 윤곽은 오른쪽에서 왼쪽으로 돌며 이음매마다 몸 안쪽으로 오목하다
  const upper = xs.map((x) => `L${f(x - half)} ${top} C${f(x - half / 3)} ${top + depth} ${f(x + half / 3)} ${top + depth} ${f(x + half)} ${top}`);
  const lower = [...xs].reverse().map((x) => `L${f(x + half)} ${bottom} C${f(x + half / 3)} ${bottom - depth} ${f(x - half / 3)} ${bottom - depth} ${f(x - half)} ${bottom}`);
  return [`M${f(left)} ${top}`, ...upper, `L${f(right)} ${top} L${f(right)} ${bottom}`, ...lower, `L${f(left)} ${bottom} Z`].join(" ");
}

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

/** 무늬를 숨기는 폭 */
export const PATTERN_MIN_W = 8;

/** 이음매 주름선을 숨기는 폭. 아주 좁은 마디에서는 선이 겹쳐 보인다 */
export const SEAM_MIN_W = 6;
