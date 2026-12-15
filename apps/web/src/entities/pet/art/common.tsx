import { ColorBrown } from "@fumineko/tokens";
import type { CSSProperties, ReactNode } from "react";
import styles from "../Pet.module.css";

/**
 * 캐릭터 넷이 함께 쓰는 붓. 같은 모양을 두 번 그린다: 먼저 굵은 잉크 선(외곽선 층), 그 위에 색(채움 층).
 * 그래서 부위 사이 이음매 없이 실루엣 하나에 외곽선 하나가 생긴다.
 */
export const INK = ColorBrown;
export const EAR_IN = "#F2B6A8";
export const BLUSH = "#F49E9E";
export const TONGUE = "#E9716E";
export const GOLD = "#F5C842";

/** 캐릭터 한 마리의 털색. base는 마디 몸통에도 쓴다 */
export interface Coat {
  base: string;
  far: string;
  leg: string;
  dark: string;
  light: string;
}

/** 외곽선 층이면 잉크로 굵게, 채움 층이면 색만 */
type Paint = { fill: string; stroke?: string; strokeWidth?: number; strokeLinejoin?: "round" };
export const paint = (ol: boolean, fill: string): Paint =>
  ol ? { fill: INK, stroke: INK, strokeWidth: 4.6, strokeLinejoin: "round" } : { fill };

/** 귀처럼 채움 층에서도 가는 선을 두르는 부위 */
export const outlined = (ol: boolean, fill: string): Paint =>
  ol ? paint(true, fill) : { fill, stroke: INK, strokeWidth: 2.3, strokeLinejoin: "round" };

/** 둥근 발. x와 폭, 다리가 시작하는 높이, 땅 높이로 그린다 */
export const paw = (x: number, top: number, w: number, ground: number) =>
  `M${x} ${top} V${ground - 4} C${x} ${ground + 1.5} ${x + w + 3} ${ground + 1.5} ${x + w + 1} ${ground - 4} L${x + w} ${top} Z`;

/** 머리를 1.18배로 키운다. 목 언저리를 중심으로 키워 몸과의 이음이 그대로다 */
export const BIG = "translate(46 56) scale(1.18) translate(-46 -56)";

/** 얼굴을 정면으로 그리는 세 캐릭터의 얼굴 좌표계. 눈, 코, 입을 가로로 조금 좁힌다 */
export const FACE = "translate(67 0) scale(.9 1) translate(-62 0)";
/** 정면 머리의 바깥 자리 */
export const HEAD_SHIFT_BY = { x: -8, y: 2, scale: 1 } as const;
export const HEAD_SHIFT = `translate(${HEAD_SHIFT_BY.x} ${HEAD_SHIFT_BY.y})`;

/** 볼 홍조. 기쁜 얼굴(최고야, 답장)은 더 짙다 */
export function Blush({ a, b, y, opacity = 0.6 }: { a: number; b: number; y: number; opacity?: number }) {
  return (
    <>
      <ellipse fill={BLUSH} opacity={opacity} cx={a} cy={y} rx="3.6" ry="2.2" />
      <ellipse fill={BLUSH} opacity={opacity} cx={b} cy={y} rx="3.6" ry="2.2" />
    </>
  );
}

/** 기뻐할 때만 보이는 혀와 늘 보이는 w 입 */
export function Mouth({ y }: { y: number }) {
  return (
    <>
      <path className={styles.tongue} fill={TONGUE} stroke={INK} strokeWidth="1.2" d={`M59.5 ${y + 1.5} Q60 ${y + 6} 62 ${y + 5.8} Q64 ${y + 5.6} 64.5 ${y + 1.5} Z`} />
      <path d={`M57 ${y} q2.5 2.6 5 0 q2.5 2.6 5 0`} stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export function Whiskers({ y }: { y: number }) {
  return (
    <path
      d={`M49 ${y} Q42 ${y - 2.5} 34 ${y - 3} M49 ${y + 2.5} Q41.5 ${y + 2.5} 33 ${y + 3.5} M49 ${y + 5} Q43 ${y + 7.5} 36 ${y + 10} M75 ${y} Q82 ${y - 2.5} 90 ${y - 3} M75 ${y + 2.5} Q82.5 ${y + 2.5} 91 ${y + 3.5} M75 ${y + 5} Q81 ${y + 7.5} 88 ${y + 10}`}
      stroke={INK}
      strokeWidth="1"
      fill="none"
      strokeLinecap="round"
    />
  );
}

/** 반짝임 하나가 있는 점 눈. 반지름 3.1이고 눈 자리보다 1만큼 아래에 둔다 */
export function Shine({ x, y, r }: { x: number; y: number; r: number }) {
  return <circle fill="#fff" cx={x + r * 0.38} cy={y - r * 0.38} r={r * 0.26} />;
}
/** 기본 표정의 점 눈 반지름. 점 눈은 어떤 표정에서도 이보다 작아지지 않아, 힘든 날에도 눈이 줄지 않고 모양과 자리로만 기분을 보인다 */
export const BASE_EYE_R = 3.1;

export function DotEyes({ a, b, y0 }: { a: number; b: number; y0: number }) {
  const y = y0 + 1;
  const r = BASE_EYE_R;
  return (
    <g className={styles.eye}>
      {[a, b].map((x) => (
        <g key={x}>
          <circle fill={INK} cx={x} cy={y} r={r} />
          <Shine x={x} y={y} r={r} />
        </g>
      ))}
    </g>
  );
}

/** 바닥 그림자 */
export function Shadow({ cx, ground }: { cx: number; ground: number }) {
  return <ellipse cx={cx} cy={ground + 1.5} rx="19" ry="2.6" fill="#2B3D2E" opacity=".18" />;
}

export type Point = readonly [x: number, y: number];
/** 몸짓의 축을 그림 좌표의 한 점으로 못 박는다. 그림 상자로 잡으면 층마다, 표정마다 상자가 달라 축이 어긋난다 */
export const turnAt = ([x, y]: Point): CSSProperties => ({ transformBox: "view-box", transformOrigin: `${x}px ${y}px` });

/** 머리 자리. pivot은 몸짓의 축이고 없으면 머리 상자의 왼쪽 아래다. 바깥 g는 자리를 옮기고, 안쪽 g는 CSS 몸짓(킁킁, 고개 들기)을 받는다. 둘을 나눠야 CSS가 자리를 덮지 않는다 */
export function HeadAt({ at, pivot, children }: { at: string; pivot?: Point | undefined; children: ReactNode }) {
  return (
    <g transform={at}>
      <g className={styles.head} style={pivot && turnAt(pivot)}>
        {children}
      </g>
    </g>
  );
}

