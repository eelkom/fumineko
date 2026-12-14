import { ColorBrown, ColorCream, ColorFlatShadow, ColorStage } from "@fumineko/tokens";
import { useId, type ReactNode } from "react";
import type { Sky } from "./sky";

/* 후미가 사는 골목(Alley)의 그림 조각. 자리와 크기는 Figma D6 시안(무대 폭 343)의 값이다 */

/** 그림 선. 후미 선과 같은 갈색이고, 후미의 손 선에 맞춰 시안(1.5)의 1.4배로 굵게 긋는다 */
export const INK = ColorBrown;
const K = 1.4;
export const LINE = 2.1;
/** 가는 선(창, 문, 연기, 별)도 같은 배율 */
const thin = (w: number) => Math.round(w * K * 100) / 100;
/** 흐리게 그리는 것(뒤 구름, 집)의 불투명도. 굵어진 선과 함께 시안보다 덜 흐리게 */
const faint = (o: number) => Math.min(1, o + 0.25);
/** 시안(Figma D6)의 무대 폭. 하늘의 구름과 별은 이 폭에 대한 비율 자리에 놓여 무대 폭이 달라도 고르게 퍼진다 */
const DESIGN_W = 343;

/**
 * 이 그림에서만 쓰는 색. 캐릭터 그림(art/*)의 털색처럼 토큰에 두지 않고, 화면 UI와 겹치는 색만 토큰에서 가져온다.
 * 바탕은 칠하지 않고, 밤에는 집 몸통만 한 단계 어둡고 창 넷 중 셋에 불이 켜진다
 */
const SUN = "#FBE3A0";
const NIGHT_LIGHT = "#F6D27A";
const NIGHT_HOUSE = "#F1EBE1";
const POSTBOX_RED = "#D9544A";
export const POSTBOX_EAR = "#F2A7A0";
/** 단골 하늘 효과의 색(Figma 단골 마당 252:3664, 252:2197, 252:3880). 아침 해돋이와 저녁 노을의 해, 구름 아래쪽의 물든 빛 */
const GLOW_SUN = "#F6C27A";
const GLOW_CLOUD = "#F8D9CF";
const NIGHT_GLOW = "#A9A5C2";
/** 단골 하늘의 위에서 아래로 칠하는 띠(위치, 색, 불투명도). 낮은 칠하지 않고 마당이 햇살을 그린다 */
export const SKY_GLOW: Partial<Record<Sky, readonly (readonly [number, string, number])[]>> = {
  morning: [
    [0, SUN, 0],
    [0.55, SUN, 0.3],
    [1, POSTBOX_EAR, 0.45],
  ],
  dusk: [
    [0, POSTBOX_EAR, 0.55],
    [0.6, GLOW_SUN, 0.35],
    [1, SUN, 0.25],
  ],
  night: [
    [0, NIGHT_GLOW, 0.4],
    [1, NIGHT_GLOW, 0.05],
  ],
};
/** 낮 햇살의 색(Figma 252:7059, 252:7060). 해에서 아래로 퍼지는 빛줄기와 후미 밑의 볕 */
const SUN_PATCH = "#F3CD6A";
export const SUN_BEAM = { light: SUN, warm: NIGHT_LIGHT, patch: SUN_PATCH } as const;

export type Scene = "day" | "night";
/** 아침과 낮과 저녁은 낮 그림, 밤은 밤 그림이다 */
export const sceneOf = (sky: Sky): Scene => (sky === "night" ? "night" : "day");

/** 비율 자리(시안 폭 343 기준 x)에 놓는 하늘 그림 하나. ax는 그림 안에서 그 자리에 맞출 x */
function At({ x, ax = 0, children }: { x: number; ax?: number; children: ReactNode }) {
  return (
    <svg x={`${((x / DESIGN_W) * 100).toFixed(2)}%`} overflow="visible">
      <g transform={`translate(${-ax} 0)`}>{children}</g>
    </svg>
  );
}

/** 해 살 8개(시안 좌표). 가운데 (30, 30)에서 바깥으로 길이 4 */
const SUN_RAYS = [
  [40.5, 30, 44.5, 30],
  [37.4, 37.4, 40.2, 40.2],
  [30, 40.5, 30, 44.5],
  [22.6, 37.4, 19.8, 40.2],
  [19.5, 30, 15.5, 30],
  [22.6, 22.6, 19.8, 19.8],
  [30, 19.5, 30, 15.5],
  [37.4, 22.6, 40.2, 19.8],
] as const;

/** 해: 살 8개와 오른쪽 아래 납작한 그림자. 단골 저녁 해(warm)는 그림자 자리까지 노을빛으로 칠한다(Figma 252:2239) */
function Sun({ warm = false }: { warm?: boolean }) {
  return (
    <g stroke={INK} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="31.5" cy="31.5" r="7" fill={warm ? GLOW_SUN : ColorFlatShadow} stroke="none" />
      <circle cx="30" cy="30" r="6.25" fill={warm ? GLOW_SUN : SUN} />
      {SUN_RAYS.map(([x1, y1, x2, y2]) => (
        <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} />
      ))}
    </g>
  );
}

/** 땅 선에서 반쯤 떠오른 아침 해(Figma 252:3705). 그림 아래끝이 땅 선에 닿는다 */
function Sunrise({ ground }: { ground: number }) {
  return (
    <At x={162.25}>
      <g data-sky-item="sunrise" transform={`translate(0 ${ground - 15.25})`} stroke={INK} strokeWidth={LINE} strokeLinecap="round">
        <path d="M6.4 15.25C6.4 11.1 9.75 7.75 13.9 7.75S21.4 11.1 21.4 15.25H6.4Z" fill={GLOW_SUN} />
        <path d="M23.4 10.8L27 9.1M19.6 6.4L21.8 3.1M13.9 4.75V0.75M8.2 6.4L6 3.1M4.4 10.8L0.75 9.1" />
      </g>
    </At>
  );
}

/** 구름 셋. 시안 낮 하늘 묶음 안의 경로와 그 왼쪽 끝 x, 불투명도 */
const CLOUDS = [
  {
    ax: 54,
    opacity: 0.5,
    d: "M57.39 35.65C53.39 35.65 53.39 29.65 58.39 29.65C59.39 24.65 67.39 23.65 69.39 27.65C72.39 22.65 81.39 24.65 80.39 29.65C86.39 28.65 88.39 35.65 83.39 35.65H57.39Z",
  },
  {
    ax: 162,
    opacity: 0.45,
    d: "M164.66 22.92C161.66 22.92 161.66 18.42 165.41 18.42C166.16 14.67 172.16 13.92 173.66 16.92C175.91 13.17 182.66 14.67 181.91 18.42C186.41 17.67 187.91 22.92 184.16 22.92H164.66Z",
  },
  {
    ax: 233,
    opacity: 0.5,
    d: "M238.11 14.37C233.11 14.37 233.11 6.87 239.36 6.87C240.61 0.62 250.61 -0.63 253.11 4.37C256.86 -1.88 268.11 0.62 266.86 6.87C274.36 5.62 276.86 14.37 270.61 14.37H238.11Z",
  },
] as const;

/** 단골 저녁에 오른쪽 위 해를 비켜 셋째 구름이 왼쪽으로 가는 거리(Figma 252:2200) */
const DUSK_CLOUD_SHIFT = 26.5;

/** 낮 그림의 해. 단골 아침은 땅에서 뜨는 해, 단골 저녁은 오른쪽 위 노을 해, 그 밖은 왼쪽 위 해다 */
function DaySun({ sky, glow, ground }: { sky: Sky; glow: boolean; ground: number }) {
  if (glow && sky === "morning") return <Sunrise ground={ground} />;
  if (glow && sky === "dusk")
    return (
      <svg x="100%" overflow="visible" data-sky-item="sun" data-side="right">
        <g transform="translate(-60.5 0.5)">
          <Sun warm />
        </g>
      </svg>
    );
  return (
    <g data-sky-item="sun">
      <Sun />
    </g>
  );
}

/**
 * 낮 하늘: 해와 흰 구름 셋. 자리는 시안의 낮 하늘 묶음(15.5, 15.5) 기준이다.
 * 단골 하늘 효과(glow)면 해 자리가 바뀌고(DaySun), 저녁은 셋째 구름이 해를 비켜 왼쪽으로 가며(Figma 252:3648, 252:2181),
 * 아침과 저녁 구름은 아래쪽이 물든다. ground는 땅 선의 y로, 아침 해가 그 위에 뜬다
 */
export function DaySky({ sky, glow, ground }: { sky: Sky; glow: boolean; ground: number }) {
  const tint = glow && (sky === "morning" || sky === "dusk");
  const shifted = glow && sky === "dusk" ? CLOUDS.length - 1 : -1;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const tintId = `cloud-tint${uid}`;
  return (
    <g data-part="day-sky">
      {tint && (
        <defs>
          <linearGradient id={tintId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.4" stopColor={ColorStage} />
            <stop offset="1" stopColor={GLOW_CLOUD} />
          </linearGradient>
        </defs>
      )}
      <DaySun sky={sky} glow={glow} ground={ground} />
      {CLOUDS.map(({ ax, opacity, d }, i) => (
        <At key={ax} x={15.5 + ax - (i === shifted ? DUSK_CLOUD_SHIFT : 0)} ax={ax}>
          <path data-sky-item="cloud" d={d} transform="translate(0 15.5)" fill={tint ? `url(#${tintId})` : ColorStage} stroke={INK} strokeWidth={LINE} strokeLinejoin="round" opacity={faint(opacity)} />
        </At>
      ))}
    </g>
  );
}

/** 네 갈래 별. (x, y)는 가운데, r은 반지름 */
const starPath = (x: number, y: number, r: number) =>
  `M${x} ${y - r}C${x} ${y - r / 3} ${x + r / 3} ${y} ${x + r} ${y}C${x + r / 3} ${y} ${x} ${y + r / 3} ${x} ${y + r}C${x} ${y + r / 3} ${x - r / 3} ${y} ${x - r} ${y}C${x - r / 3} ${y} ${x} ${y - r / 3} ${x} ${y - r}Z`;
/** 별 다섯의 시안 자리(가운데 x, y, 반지름) */
const STARS = [
  [70.75, 24, 2.5],
  [112.75, 44, 2],
  [160.75, 24, 2],
  [212.75, 12, 2.5],
  [318.75, 20, 2.5],
] as const;

/** 밤 하늘: 왼쪽 위 초승달과 네 갈래 별 다섯 */
export function NightSky() {
  return (
    <g data-part="stars">
      <path
        data-sky-item="moon"
        transform="translate(22 9.5)"
        d="M8.75 12.5C3.95 13.3 0.75 17.3 0.75 21.3C0.75 26.1 4.75 30.1 9.55 30.1C12.75 30.1 15.15 28.5 16.75 26.1C11.15 26.9 6.35 22.9 6.35 18.1C6.35 15.7 7.15 14.1 8.75 12.5Z"
        fill={NIGHT_LIGHT}
        stroke={INK}
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {STARS.map(([x, y, r]) => (
        <At key={x} x={x}>
          <path data-sky-item="star" d={starPath(0, y, r)} fill={NIGHT_LIGHT} stroke={INK} strokeWidth={thin(1)} strokeLinejoin="round" />
        </At>
      ))}
    </g>
  );
}

/** 창 하나의 칠. 밤에 불 켜진 창만 노란 불빛이다 */
const windowFill = (lit: boolean, body: string) => ({
  fill: lit ? NIGHT_LIGHT : body,
  fillOpacity: lit ? 0.85 : 1,
});

/** 십자 창 하나. (x, y)는 왼쪽 위 */
function CrossWindow({ x, y, body, lit }: { x: number; y: number; body: string; lit: boolean }) {
  return (
    <g data-window={lit ? "lit" : "dark"}>
      <rect x={x} y={y} width="6.8" height="6.8" rx="0.9" strokeWidth={thin(1.2)} {...windowFill(lit, body)} />
      <path d={`M${x - 0.6} ${y + 3.4}H${x + 7.4}M${x + 3.4} ${y - 0.6}V${y + 7.4}`} strokeWidth={thin(0.75)} />
    </g>
  );
}

/**
 * 왼쪽의 낮고 통통한 집 세 채(세모 지붕과 굴뚝에 동그란 창, 둥근 지붕에 아치 문, 세모 지붕에 십자 창 둘).
 * 묶음은 지붕 위끝에서 땅 선까지 HOUSES_HEIGHT이고 아래 끝이 ground(땅 선 가운데)다. 벽과 아치 문이 땅 선에 닿아 집이 땅에 선다.
 * 몸통 선은 시안처럼 안쪽으로 그린다. 밤에는 창 넷 중 셋(동그란 창과 십자 창 둘)에 불이 켜지고, 낮에는 굴뚝 위에 연기 점 둘이 오른다.
 * homeDark면 맨 왼쪽 후미네 집 창만 꺼진다(후미네 마당에서 불을 끈 밤)
 */
export function Houses({ ground, scene, homeDark = false }: { ground: number; scene: Scene; homeDark?: boolean }) {
  const night = scene === "night";
  const body = night ? NIGHT_HOUSE : ColorStage;
  const half = LINE / 2;
  const box = (x: number, y: number, w: number, h: number, part?: string) => (
    <rect data-part={part} x={x + half} y={y + half} width={w - LINE} height={h - LINE} fill={body} />
  );
  return (
    <g data-part="houses" transform={`translate(5 ${ground - HOUSES_HEIGHT})`} opacity={faint(night ? 0.6 : 0.5)} stroke={INK} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round">
      {box(32, 3, 5, 9)}
      <path d="M7.76 20C5.02 20 3.71 16.62 5.74 14.78L19.98 1.83C21.13 0.79 22.87 0.79 24.02 1.83L38.26 14.78C40.29 16.62 38.98 20 36.24 20H7.76Z" fill={body} />
      {box(3, 20, 38, HOUSES_HEIGHT - 20, "wall")}
      <circle data-part="home-window" data-window={night && !homeDark ? "lit" : "dark"} cx="22" cy="32" r="3.9" strokeWidth={thin(1.2)} {...windowFill(night && !homeDark, body)} />
      {box(62, 39, 26, HOUSES_HEIGHT - 39, "wall")}
      <path d="M59 39C59 30 66 25 75 25C84 25 91 30 91 39H59Z" fill={body} />
      <path data-part="door" data-window="dark" d="M72.1 94.4V89.5C72.1 87.9 73.4 86.6 75 86.6C76.6 86.6 77.9 87.9 77.9 89.5V94.4Z" fill={body} strokeWidth={thin(1.2)} />
      <path d="M106.7 28C103.85 28 102.61 24.4 104.85 22.64L119.15 11.45C120.24 10.6 121.76 10.6 122.85 11.45L137.15 22.64C139.39 24.4 138.15 28 135.3 28H106.7Z" fill={body} />
      {box(101, 28, 40, HOUSES_HEIGHT - 28, "wall")}
      <CrossWindow x={109.6} y={35.6} body={body} lit={night} />
      <CrossWindow x={125.6} y={35.6} body={body} lit={night} />
      {!night && (
        <g data-part="smoke" fill="none" strokeWidth={thin(1)}>
          <circle cx="35" cy="-6" r="1.5" />
          <circle cx="39" cy="-13" r="1" />
        </g>
      )}
    </g>
  );
}

/** 우체통 그림 높이(받침 아래 끝까지)와 무대 오른쪽 끝에서 들어온 거리(시안 343 - 297) */
export const POSTBOX = { height: 63, right: 46 } as const;
/** 우체통 투입구(우체통 그림 좌표). 소식 봉투가 여기에 꽂힌다 */
export const MAIL_SLOT = { x: 10, y: 24, width: 18, height: 3.5 } as const;
/** 집 세 채 묶음의 높이(지붕 위끝에서 땅 선까지) */
const HOUSES_HEIGHT = 95;

/**
 * 고양이 귀 우체통. 귀가 몸과 한 외곽선이고(귀 끝은 살짝 뾰족) 빨간 몸이 갈색 받침 위에 바로 선다.
 * 투입구, 크림색 손글씨 POST, 집 몸통색 꺼내는 문, 오른쪽으로 납작한 그림자. 그림은 폭 38, 높이 POSTBOX.height이고 받침 아래 끝이 땅 선 가운데다.
 * 소식 봉투는 오늘 화면이 투입구 자리에 따로 꽂는다(NewsEnvelope)
 */
/** POST 글씨는 시안대로 언어와 상관없이 Gaegu 굵게. 글꼴은 style로 준다(SVG 속성 안의 CSS 변수는 브라우저마다 다르게 읽는다) */
const POST_FONT = { fontFamily: "var(--font-gaegu, 'Gaegu'), var(--font-family-hand)" } as const;

export function PostBox() {
  const body =
    "M5 59.4C4 59.4 3 58.4 3 57.4V22.4C3 18.4 3.8 15.4 5.2 13.4V4.6C5.2 1 8.2 -0.4 10.6 1.8L15.6 7.3C17.8 6.7 20.2 6.7 22.4 7.3L27.4 1.8C29.8 -0.4 32.8 1 32.8 4.6V13.4C34.2 15.4 35 18.4 35 22.4V57.4C35 58.4 34 59.4 33 59.4H5Z";
  return (
    <g data-part="postbox">
      <path d={body} transform="translate(2.5 0)" fill={ColorFlatShadow} />
      <path d={body} fill={POSTBOX_RED} stroke={INK} strokeWidth={LINE} strokeLinecap="round" />
      <path d="M7.5 10L8.5 4L13 7.5Z" fill={POSTBOX_EAR} stroke={INK} strokeWidth={thin(1)} strokeLinejoin="round" />
      <path d="M25 7.5L29.5 4L30.5 10Z" fill={POSTBOX_EAR} stroke={INK} strokeWidth={thin(1)} strokeLinejoin="round" />
      <rect {...MAIL_SLOT} rx={MAIL_SLOT.height / 2} fill={INK} />
      <text x="19" y="37.8" textAnchor="middle" fill={ColorCream} style={POST_FONT} fontSize="8" fontWeight="700" letterSpacing="0.32">
        POST
      </text>
      <rect y="59" width="38" height="4" rx="1.5" fill={INK} />
      <rect x="11.75" y="44.75" width="14.5" height="9.5" rx="1.75" fill={ColorStage} stroke={INK} strokeOpacity="0.5" strokeWidth={LINE} />
    </g>
  );
}
