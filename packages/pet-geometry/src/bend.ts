import { BODY_CY, FRAME } from "./frame";
import { linkCenterX, linkX } from "./layout";

/**
 * 놀이 동작에서 허리는 하나의 곡선이 된다. u는 꼬리 쪽 끝(0)에서 가슴 쪽 끝(1)까지다.
 * 두 끝은 제자리에 평평하게 머물러 허리가 뒷몸·앞몸과 꺾이지 않고 이어지고 다리는 땅에 붙어 있다.
 * - surf: 마루 하나가 허리를 따라 지나간다. sin^2 포락선이 두 끝을 붙잡는다.
 * - stretch: 낮고 느린 surf.
 * - roll: 앞구르기. 가슴 뒤에서 생긴 고리(늘어난 사이클로이드)가 엉덩이 쪽으로 굴러간다.
 *   회전각이 창 안에서 0에서 2pi로 부드럽게 늘고, 창 밖의 허리는 평평하다.
 */
export type Move = "surf" | "stretch" | "roll";

export const MOVE_MS: Record<Move, number> = { surf: 5000, stretch: 3400, roll: 3600 };
/** 동작 줄이기에서 한 장면을 보여 주는 시간 */
export const REDUCED_MOVE_MS = 1600;
/** 걷다가 멈출 때 다리가 자리 잡는 시간 */
export const SETTLE_MS = 600;
const RAMP_MS: Record<Move, number> = { surf: 600, stretch: 1000, roll: 600 };
const SWAY: Record<Exclude<Move, "roll">, { amp: number; periodMs: number }> = {
  surf: { amp: 1, periodMs: 1500 },
  stretch: { amp: 0.35, periodMs: 2600 },
};

const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 동작이 시작하고 끝날 때 크기를 부드럽게 키우고 줄이는 0~1 */
export const moveEnvelope = (move: Move, t: number, ms: number): number =>
  smooth(clamp01(Math.min(t / RAMP_MS[move], (ms - t) / RAMP_MS[move])));

export interface LinkPose {
  /** 마디 무늬를 옮길 양(평평할 때 자리 기준) */
  dx: number;
  dy: number;
  /** 도(degree). 마디 가운데(linkW/2, BODY_CY)를 중심으로 돈다 */
  angle: number;
}

export interface BendFrame {
  /** 허리 전체 곡선. 굵은 선으로 그린다 */
  path: string;
  /** roll에서 고리의 먼 쪽 절반. 가까운 쪽 위로 지나가도록 다시 그린다 */
  topPath: string;
  /** topPath를 이 번호의 마디 무늬 앞에 끼운다. 없으면 맨 뒤 */
  topBeforeLink: number | null;
  links: LinkPose[];
}

/** 마디 n개 허리의 t(ms) 시점 모양. envelope는 moveEnvelope 값이다. */
export function bendFrame(move: Move, n: number, t: number, ms: number, envelope: number): BendFrame {
  const len = n * FRAME.linkW;
  const x0 = FRAME.rearW - FRAME.linkOverlap;
  const L = len + FRAME.linkOverlap * 2;
  const lambda = Math.max(len * 0.75, FRAME.linkW * 3);
  const R = Math.max(30, len * 0.06);
  const wu = Math.min(0.9, (R * 4) / L);
  const u0 = wu / 2;
  const u1 = 1 - wu / 2;
  const mid = u1 - (u1 - u0) * smooth(clamp01(t / ms));

  const point =
    move === "roll"
      ? (u: number): [number, number] => {
          const amp = R * envelope;
          const th = 2 * Math.PI * smooth(clamp01((u - mid) / wu + 0.5));
          return [x0 + u * L + amp * Math.sin(th), BODY_CY - amp * (1 - Math.cos(th))];
        }
      : (u: number): [number, number] => {
          const { amp: a, periodMs } = SWAY[move];
          const amp = Math.max(26, len * 0.08) * a * envelope;
          const x = x0 + u * L;
          const crest = 0.25 + 0.75 * Math.sin(2 * Math.PI * ((x - x0) / lambda - t / periodMs));
          return [x, BODY_CY - amp * Math.sin(Math.PI * u) ** 2 * crest];
        };

  /** 약 1.5 단위 간격으로 점을 찍고, 끝점은 늘 포함해 허리가 앞몸에 꼭 닿게 한다. */
  const trace = (a: number, b: number) => {
    const steps = Math.max(1, Math.ceil(((b - a) * L) / 1.5));
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const [x, y] = point(a + ((b - a) * i) / steps);
      d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(2)}`;
    }
    return d;
  };

  const uOf = (k: number) => (linkCenterX(k) - x0) / L;
  const links = Array.from({ length: n }, (_, k): LinkPose => {
    const u = uOf(k);
    const [x, y] = point(u);
    const [xa, ya] = point(u - 0.5 / L);
    const [xb, yb] = point(u + 0.5 / L);
    return {
      dx: x - FRAME.linkW / 2 - linkX(k),
      dy: y - BODY_CY,
      angle: (Math.atan2(yb - ya, xb - xa) * 180) / Math.PI,
    };
  });

  if (move !== "roll") return { path: trace(0, 1), topPath: "", topBeforeLink: null, links };
  const first = links.findIndex((_, k) => uOf(k) >= mid);
  return { path: trace(0, 1), topPath: trace(mid, mid + wu / 2), topBeforeLink: first === -1 ? null : first, links };
}

/** 동작 줄이기: 움직임 없이 그 동작의 한 장면 */
export const stillFrame = (move: Move, n: number): BendFrame =>
  bendFrame(move, n, REDUCED_MOVE_MS * (move === "roll" ? 0.5 : 0.3), REDUCED_MOVE_MS, 1);
