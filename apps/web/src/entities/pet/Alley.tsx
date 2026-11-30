"use client";

import { ColorBrown, ColorCollar, ColorCream, ColorMood4 } from "@fumineko/tokens";
import { memo, useId, useSyncExternalStore } from "react";
import { skyAt, type Sky } from "./sky";

const W = 420;
const H = 172;
const GROUND = 142;
/** 골목 땅이 그림 아래에서 시작하는 높이. 다른 무대가 제 땅을 골목 땅에 맞출 때 쓴다 */
export const ALLEY_GROUND_INSET = H - GROUND;

interface Palette {
  skyTop: string;
  skyBottom: string;
  far: string;
  farWindow: string;
  ground: string;
  mark: string;
  wall: string;
  wallCap: string;
  joint: string;
  ink: string;
}

const WINDOW_LIGHT = ColorMood4;
/**
 * 시각마다 하늘, 먼 집, 땅, 담장 색. 선은 후미 선(갈색)과 같고, 밤에만 한 단계 어둡다.
 * 캐릭터 그림(art/*)의 털색처럼 이 그림에서만 쓰는 팔레트라 토큰에 두지 않는다. 화면 UI와 겹치는 색만 토큰에서 가져온다.
 */
const PALETTES: Record<Sky, Palette> = {
  morning: {
    skyTop: "#e8efdc",
    skyBottom: "#cddfca",
    far: "#b7ceb8",
    farWindow: "#c9dcc8",
    ground: "#a2c1a6",
    mark: "#90b095",
    wall: "#eadfcc",
    wallCap: "#e0d2bb",
    joint: "#cdbb9f",
    ink: ColorBrown,
  },
  day: {
    skyTop: "#b9d4bd",
    skyBottom: "#a9c9ae",
    far: "#98ba9e",
    farWindow: "#a9c8ae",
    ground: "#94b89a",
    mark: "#86ab8d",
    wall: "#eadfcc",
    wallCap: "#e0d2bb",
    joint: "#cdbb9f",
    ink: ColorBrown,
  },
  dusk: {
    skyTop: "#f1c7aa",
    skyBottom: "#dcd2b0",
    far: "#bdae97",
    farWindow: WINDOW_LIGHT,
    ground: "#a7b48f",
    mark: "#96a481",
    wall: "#e6d6be",
    wallCap: "#dac6a8",
    joint: "#c6ae8c",
    ink: ColorBrown,
  },
  night: {
    skyTop: "#2c4350",
    skyBottom: "#476261",
    far: "#36504f",
    farWindow: WINDOW_LIGHT,
    ground: "#4e675d",
    mark: "#455d55",
    wall: "#cfc9ba",
    wallCap: "#c3baa7",
    joint: "#aca28f",
    ink: "#2a160b",
  },
};

/** 먼 지붕선의 집들. top은 벽 위 y, roof는 지붕 높이, windows는 창 수. 기와집(tile)은 처마가 살짝 들린 낮은 지붕이다 */
const HOUSES = [
  { x: -6, top: 74, w: 58, roof: 16, windows: 2, kind: "gable" },
  { x: 52, top: 52, w: 40, roof: 24, windows: 1, kind: "gable" },
  { x: 96, top: 82, w: 76, roof: 10, windows: 2, kind: "tile" },
  { x: 176, top: 62, w: 46, roof: 20, windows: 1, kind: "gable" },
  { x: 226, top: 76, w: 52, roof: 14, windows: 2, kind: "gable" },
  { x: 282, top: 56, w: 44, roof: 26, windows: 1, kind: "gable" },
  { x: 330, top: 80, w: 96, roof: 12, windows: 2, kind: "gable" },
] as const;
type House = (typeof HOUSES)[number];

function housePath({ x, top, w, roof, kind }: House): string {
  if (kind === "tile") return `M${x} ${GROUND} V${top} H${x - 8} Q${x + 4} ${top - 2} ${x + 10} ${top - roof} H${x + w - 10} Q${x + w - 4} ${top - 2} ${x + w + 8} ${top} H${x + w} V${GROUND} Z`;
  return `M${x} ${GROUND} V${top} L${x + w / 2} ${top - roof} L${x + w} ${top} V${GROUND} Z`;
}

/** 밤에 불 켜진 창. 집마다 창 몇 개를 정해진 규칙으로 꺼 두어 골목이 고르게 밝지 않게 한다 */
const isLitWindow = (house: House, i: number) => (house.x + i) % 3 !== 1;

function Houses({ p, night }: { p: Palette; night: boolean }) {
  return (
    <g>
      {HOUSES.map((house) => (
        <g key={house.x}>
          <path d={housePath(house)} fill={p.far} />
          {Array.from({ length: house.windows }, (_, i) => {
            const wx = house.x + (house.w / (house.windows + 1)) * (i + 1) - 4;
            const opacity = night ? (isLitWindow(house, i) ? 0.95 : 0.25) : 0.7;
            return <rect key={i} x={wx} y={house.top + 8} width="8" height="9" rx="1" fill={p.farWindow} opacity={opacity} />;
          })}
        </g>
      ))}
    </g>
  );
}

function Pole({ p, x }: { p: Palette; x: number }) {
  return (
    <g stroke={p.far} strokeLinecap="round">
      <line x1={x} x2={x} y1="26" y2={GROUND} strokeWidth="4" />
      <line x1={x - 9} x2={x + 9} y1="34" y2="34" strokeWidth="3" />
      <path d={`M-10 44 Q${x / 2} 58 ${x} 36 Q${x + (W - x) / 2} 56 ${W + 10} 40`} fill="none" strokeWidth="1.2" />
    </g>
  );
}

function Wall({ p, top }: { p: Palette; top: number }) {
  const cap = 8;
  const rowH = (GROUND - top - cap) / 2;
  const bw = 30;
  return (
    <g>
      <rect x="-2" y={top + cap} width={W + 4} height={GROUND - top - cap} fill={p.wall} />
      {[0, 1].map((r) => {
        const y = top + cap + r * rowH;
        const off = r % 2 ? bw / 2 : 0;
        return (
          <g key={r}>
            {r > 0 && <line x1="0" x2={W} y1={y} y2={y} stroke={p.joint} strokeWidth="1.5" />}
            {Array.from({ length: Math.ceil(W / bw) + 1 }, (_, i) => {
              const x = i * bw - off;
              return <line key={i} x1={x} x2={x} y1={y + 1} y2={y + rowH - 1} stroke={p.joint} strokeWidth="1.5" />;
            })}
          </g>
        );
      })}
      <rect x="-2" y={top} width={W + 4} height={cap} fill={p.wallCap} stroke={p.ink} strokeWidth="2" />
    </g>
  );
}

/** 빨간 우체통. 투입구에 편지 한 장이 살짝 나와 있다. (cx, 바닥 y) 기준 */
function PostBox({ cx, base, ink }: { cx: number; base: number; ink: string }) {
  const w = 30;
  const h = 60;
  const x = cx - w / 2;
  const top = base - h;
  return (
    <g data-part="postbox">
      <rect x={cx - 5} y={base - 8} width="10" height="10" fill="#8a2f28" stroke={ink} strokeWidth="2" />
      <path d={`M${x} ${base - 8} V${top + 12} Q${x} ${top} ${cx} ${top} Q${x + w} ${top} ${x + w} ${top + 12} V${base - 8} Z`} fill={ColorCollar} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
      <path d={`M${x + 1.5} ${top + 14} H${x + w - 1.5}`} stroke="#b8433b" strokeWidth="4" />
      <rect x={cx - 9} y={top + 20} width="18" height="4" rx="2" fill={ink} />
      <rect x={cx - 6} y={top + 16.5} width="11" height="7" rx="1" fill={ColorCream} stroke={ink} strokeWidth="1.2" transform={`rotate(-8 ${cx} ${top + 20})`} />
      <rect x={cx - 7} y={top + 32} width="14" height="9" rx="1.5" fill={ColorCream} opacity=".85" />
    </g>
  );
}

/** 밤하늘의 별과 초승달. 달은 밝은 원을 하늘색 원으로 가려 초승달로 만든다 */
function Stars({ skyColor }: { skyColor: string }) {
  const pts = [[30, 18], [78, 34], [128, 14], [196, 26], [250, 12], [298, 30], [356, 20], [404, 36]] as const;
  return (
    <g data-part="stars" fill={ColorCream}>
      {pts.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.3" opacity=".8" />
      ))}
      <circle cx="330" cy="40" r="10" fill="#f3e7c4" />
      <circle cx="335" cy="36" r="9" fill={skyColor} />
    </g>
  );
}

/**
 * 후미가 사는 골목. 하늘, 먼 지붕선과 전봇대, 담장, 바닥 띠, 머리 쪽 끝의 빨간 우체통을 그린다.
 * 그림 좌표는 폭 420, 높이 172(땅은 142부터)이고 오른쪽(머리 쪽) 끝에 맞춘다. height가 크면 늘어난 만큼 위쪽 하늘이 넓어진다.
 * 기분이나 날씨로 어두워지지 않는다. 밤은 불 켜진 창이 있는 하늘이다.
 */
export const Alley = memo(function Alley({ sky, height = H, postbox = true }: { sky: Sky; height?: number; postbox?: boolean }) {
  const p = PALETTES[sky];
  const night = sky === "night";
  const dy = height - H;
  // 한 화면에 골목이 둘 있어도 그라디언트 id가 겹치지 않게 한다
  const gid = `alley-sky${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg data-sky={sky} width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="1" stopColor={p.skyBottom} />
        </linearGradient>
      </defs>
      <rect width={W} height={GROUND + dy} fill={`url(#${gid})`} />
      {night && <Stars skyColor={p.skyTop} />}
      <g transform={`translate(0 ${dy})`}>
        <Houses p={p} night={night} />
        <Pole p={p} x={150} />
        <Wall p={p} top={100} />
        <rect y={GROUND} width={W} height={H - GROUND} fill={p.ground} />
        <line x1="0" x2={W} y1={GROUND} y2={GROUND} stroke={p.ink} strokeOpacity=".18" strokeWidth="1.5" />
        <g stroke={p.mark} strokeLinecap="round">
          {Array.from({ length: 10 }, (_, i) => (
            <line key={`a${i}`} x1={14 + i * 44} x2={28 + i * 44} y1="152" y2="152" strokeWidth="3" />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <line key={`b${i}`} x1={36 + i * 88} x2={44 + i * 88} y1="162" y2="162" strokeWidth="2.5" />
          ))}
        </g>
        {postbox && <PostBox cx={W - 24} base={GROUND + 6} ink={p.ink} />}
      </g>
    </svg>
  );
});

const SKY_CHECK_MS = 5 * 60 * 1000;
const subscribeSky = (onChange: () => void) => {
  const timer = setInterval(onChange, SKY_CHECK_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
};

/** 지금 하늘. 서버 렌더와 첫 그림은 낮이고, 브라우저에서 기기 시각으로 맞춘 뒤 5분마다와 탭이 다시 보일 때 다시 본다 */
export function useSky(): Sky {
  return useSyncExternalStore(subscribeSky, () => skyAt(new Date()), () => "day");
}

/** 지금 시각의 하늘로 그린 골목. 오늘 화면 말고는 우체통 없이 쓴다(돌아보기 월간과 주간, 후미 탭 놀기 무대) */
export function SkyAlley({ height = H, postbox = false }: { height?: number; postbox?: boolean }) {
  const sky = useSky();
  return <Alley sky={sky} height={height} postbox={postbox} />;
}
