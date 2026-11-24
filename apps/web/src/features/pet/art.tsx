import type { PatternId, Rarity } from "@nobinobi/domain";
import { FRAME } from "@nobinobi/pet-geometry";
import { linkColor } from "@/shared/colors";
import styles from "./Pet.module.css";

/**
 * 닥스훈트 그림. 납작한 2D, 짧은 다리와 큰 머리. 같은 모양을 두 번 그린다:
 * 먼저 굵은 잉크 선(외곽선 층), 그 위에 색(채움 층). 그래서 부위 사이 이음매 없이 실루엣 하나에 외곽선 하나가 생긴다.
 * 좌표는 프로토타입 그대로다. 다른 캐릭터는 마이페이지 작업에서 더한다.
 */
export const INK = "#3A1D0E";
export const COAT = { base: "#C97A45", far: "#A9622F", leg: "#C97A45", dark: "#7E3F1E", light: "#E6AA78" } as const;
const BLUSH = "#F49E9E";
const TONGUE = "#E9716E";
const GIFT_BOW = "#F2918C";
const RARE_EDGE = "#F5C842";

/** 외곽선 층이면 잉크로 굵게, 채움 층이면 색만 */
type Paint = { fill: string; stroke?: string; strokeWidth?: number; strokeLinejoin?: "round" };
export const paint = (ol: boolean, fill: string): Paint =>
  ol ? { fill: INK, stroke: INK, strokeWidth: 4.6, strokeLinejoin: "round" } : { fill };

const { bodyY: Y, bodyH: H } = FRAME;

export function Rear({ ol }: { ol: boolean }) {
  return (
    <g className={styles.rear}>
      {!ol && <ellipse cx="38" cy="109.5" rx="19" ry="2.6" fill="#2B3D2E" opacity=".18" />}
      <path className={styles.tail} {...paint(ol, COAT.base)} d="M21 64 C12 60 8 50 10 40 C11 35.5 16 36.5 15.5 41 C14.5 49 18 56 25 60 Z" />
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, COAT.far)} d="M40 78 L40 101 Q40 107 46 107 L51 107 Q55 107 53 103 L50 101 L50 78 Z" />
      <path {...paint(ol, COAT.base)} d="M61 58 L34 58 C22 58 16 64 16 71 C16 79 22 84 34 84 L61 84 Z" />
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, COAT.leg)} d="M24 83 L24 102 Q24 108 30 108 L36 108 Q40.5 108 38.5 104 L35 102 L35 83 Z" />
    </g>
  );
}

function Head({ ol }: { ol: boolean }) {
  return (
    <g className={styles.head}>
      <circle {...paint(ol, COAT.base)} cx="56" cy="39" r="22" />
      <ellipse {...paint(ol, COAT.base)} cx="76" cy="48" rx="12.5" ry="9" />
      {!ol && (
        <>
          <ellipse fill={COAT.light} cx="78" cy="51" rx="9" ry="5" />
          <ellipse fill={BLUSH} opacity=".6" cx="67" cy="49.5" rx="4" ry="2.4" />
          <path className={styles.tongue} fill={TONGUE} stroke={INK} strokeWidth="1.2" d="M79.5 53.4 Q79.8 58.6 82.3 58.4 Q84.8 58.2 84.6 53 Z" />
          <path d="M86.3 48.6 C86.3 51 85.2 52.6 83 53.2 C80.5 53.9 78 53.4 76.4 51.6 Q75.8 50.9 75.7 50" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse fill={INK} cx="86.5" cy="45.5" rx="3.8" ry="3" />
          <g className={styles.eye}>
            <circle fill={INK} cx="66" cy="38" r="3.5" />
            <circle fill="#fff" cx="67.3" cy="36.6" r="1.15" />
          </g>
        </>
      )}
      <g className={styles.ear}>
        <path
          {...(ol ? paint(true, INK) : { fill: COAT.dark, stroke: INK, strokeWidth: 2.3, strokeLinejoin: "round" as const })}
          d="M46 23 C38 25 34.5 37 35.5 51 C36.5 63 42 70 48.5 68 C54.5 66 55.5 55 54.5 44 C54 35 52 27 46 23 Z"
        />
      </g>
    </g>
  );
}

export function Front({ ol }: { ol: boolean }) {
  return (
    <g className={styles.front}>
      {!ol && <ellipse cx="26" cy="109.5" rx="19" ry="2.6" fill="#2B3D2E" opacity=".18" />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, COAT.far)} d="M10 79 L10 101 Q10 107 16 107 L21 107 Q25 107 23 103 L20 101 L20 79 Z" />
      <path {...paint(ol, COAT.base)} d="M-1 58 L22 58 C34 58 42 64 44 72 C46 80 40 86 30 86 L-1 84 Z" />
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, COAT.leg)} d="M26 84 L26 102 Q26 108 32 108 L38 108 Q42.5 108 40.5 104 L37 102 L37 84 Z" />
      <path {...paint(ol, COAT.base)} d="M14 64 C18 54 28 47 40 46 C48 45.5 54 48 57 52 C52 62 44 70 34 72 C26 73.5 18 70 14 64 Z" />
      {!ol && <path fill={COAT.light} d="M24 60 C34 58 42 63 44 71 C45.5 78 41 84.5 33 85.5 C35 77 32 67 24 60 Z" />}
      <Head ol={ol} />
    </g>
  );
}

/** 목도리. 색은 가장 최근 기록의 기분 색이다 */
export function Scarf({ color }: { color: string }) {
  return (
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round" fill={color}>
      <path d="M33 52 C39 58 48 61 56 58.5 L57.5 64.5 C48 67.5 38.5 64.5 30.5 58 Z" />
      <path d="M39 61 L35 73 L43.5 69.5 Z" />
    </g>
  );
}

function starPath(cx: number, cy: number, r: number) {
  let d = "";
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    d += `${k ? "L" : "M"}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

export function Motif({ patternId, ink }: { patternId: PatternId; ink: string }) {
  const cy = Y + 13;
  const line = { stroke: ink, strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (patternId) {
    case "ribbon": {
      const y = Y + 12;
      const edge = { stroke: INK, strokeOpacity: 0.55, strokeWidth: 1, strokeLinejoin: "round" as const };
      return (
        <g transform={`translate(11.5 ${Y + 7}) rotate(-24) scale(.82) translate(-20 ${-y})`}>
          <path fill={ink} {...edge} d={`M18.6 ${y + 1} L16 ${y + 8} L18.4 ${y + 7.2} L19.6 ${y + 8.8} L20.4 ${y + 1.6} Z M21.4 ${y + 1} L24 ${y + 8} L21.6 ${y + 7.2} L20.4 ${y + 8.8} L19.6 ${y + 1.6} Z`} />
          <path fill={ink} {...edge} d={`M20 ${y} C17 ${y - 6} 10.5 ${y - 6.5} 10.5 ${y - 1} C10.5 ${y + 4} 16.5 ${y + 4.5} 20 ${y} Z M20 ${y} C23 ${y - 6} 29.5 ${y - 6.5} 29.5 ${y - 1} C29.5 ${y + 4} 23.5 ${y + 4.5} 20 ${y} Z`} />
          <path d={`M18.4 ${y - 0.2} C16.2 ${y - 3} 13.6 ${y - 3} 13.4 ${y - 1} M21.6 ${y - 0.2} C23.8 ${y - 3} 26.4 ${y - 3} 26.6 ${y - 1}`} stroke={INK} strokeOpacity=".35" strokeWidth="1" fill="none" strokeLinecap="round" />
          <path d={`M12.6 ${y - 2.6} q.8 -2 3 -2.2`} stroke="#fff" strokeOpacity=".75" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <rect x="18" y={y - 2.4} width="4" height="4.8" rx="1.8" fill={ink} {...edge} />
        </g>
      );
    }
    case "wave":
      return <path {...line} d={`M6 ${cy - 3.5} q3.5 -3 7 0 t7 0 t7 0 t7 0 M6 ${cy + 3.5} q3.5 -3 7 0 t7 0 t7 0 t7 0`} />;
    case "knit":
      return <path {...line} d={`M8 ${cy - 4} l3 3 l3 -3 M17 ${cy - 4} l3 3 l3 -3 M26 ${cy - 4} l3 3 l3 -3 M8 ${cy + 3} l3 3 l3 -3 M17 ${cy + 3} l3 3 l3 -3 M26 ${cy + 3} l3 3 l3 -3`} />;
    case "stripe":
      return (
        <>
          <rect x="5" y={Y + 8} width="30" height="3.5" fill={ink} />
          <rect x="5" y={Y + 14.5} width="30" height="3.5" fill={ink} />
        </>
      );
    case "dots":
      return (
        <>
          <circle cx="10" cy={cy - 3} r="2.6" fill={ink} />
          <circle cx="22" cy={cy + 4} r="2.6" fill={ink} />
          <circle cx="31" cy={cy - 4} r="2.6" fill={ink} />
        </>
      );
    case "zigzag":
      return <path {...line} strokeWidth={2} d={`M6 ${cy + 2} l4.67 -4 l4.67 4 l4.67 -4 l4.67 4 l4.67 -4 l4.67 4`} />;
    case "hearts":
      return (
        <>
          {[[11, cy - 2.5], [20, cy + 3.5], [29, cy - 2.5]].map(([x = 0, y = 0]) => (
            <path key={x} fill={ink} d={`M${x} ${y + 3.4} C${x - 4.8} ${y} ${x - 3.3} ${y - 3.8} ${x} ${y - 1.7} C${x + 3.3} ${y - 3.8} ${x + 4.8} ${y} ${x} ${y + 3.4} Z`} />
          ))}
        </>
      );
    case "galaxy":
      return (
        <>
          <rect x="3" y={Y + 3} width="34" height="20" rx="6" fill="#2E3A6E" />
          <path fill="#FFE58A" d={starPath(14, cy - 2, 4)} />
          <circle cx="27" cy={cy + 4} r="1.3" fill="#fff" />
          <circle cx="31" cy={cy - 5} r="1" fill="#fff" />
          <circle cx="9" cy={cy + 6} r="1" fill="#fff" />
        </>
      );
    case "rainbow":
      return (
        <>
          {([5, 4, 3, 2] as const).map((m, i) => (
            <rect key={m} x="3" y={Y + 4 + i * 4.6} width="34" height="4" fill={linkColor(m)} />
          ))}
        </>
      );
    case "gold":
      return (
        <>
          <rect x="3" y={Y + 3} width="34" height="20" rx="6" fill={RARE_EDGE} />
          <path fill="#FFF3C4" d={starPath(20, cy, 6)} />
        </>
      );
  }
}

/**
 * 마디 하나의 무늬(마디 안쪽 좌표 x 0..linkW). 기록·집중 마디는 그날 색 천 조각 위에 흰 무늬를 얹어
 * 이웃 마디로 넘어가지 않는다. 선물 마디는 털 위에 리본 하나만 달고, 이어진 선물 덩이의 첫 마디에만 단다.
 */
export function LinkPattern(props: { patternId: PatternId; rarity: Rarity; ground: string | null; continuesGift: boolean }) {
  const { patternId, rarity, ground, continuesGift } = props;
  const edge = rarity === "rare" && <rect x="2" y={Y + 2} width="36" height="22" rx="7" fill="none" stroke={RARE_EDGE} strokeWidth="2" />;
  if (continuesGift) return edge || null;
  const gift = ground === null;
  return (
    <>
      {!gift && rarity !== "epic" && <rect x="3" y={Y + 3} width="34" height="20" rx="6" fill={ground} />}
      <Motif patternId={patternId} ink={gift ? GIFT_BOW : "#fff"} />
      {edge}
    </>
  );
}

export const LINK_BODY = { y: Y, height: H, rx: FRAME.linkRadius } as const;
