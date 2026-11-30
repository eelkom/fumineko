import type { PatternId, Rarity } from "@fumineko/domain";
import { FRAME } from "@fumineko/pet-geometry";
import { linkColor } from "@/shared/lib/colors";
import { GOLD, INK } from "./art/common";

/** 마디 무늬. 캐릭터 몸은 `art/`에 캐릭터마다 있고, 마디 무늬는 넷이 함께 쓴다. */
const GIFT_BOW = "#F2918C";
const { bodyY: Y, bodyH: H } = FRAME;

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
          <rect x="3" y={Y + 3} width="34" height="20" rx="6" fill={GOLD} />
          <path fill="#FFF3C4" d={starPath(20, cy, 6)} />
        </>
      );
  }
}

/**
 * 마디 하나의 무늬(마디 안쪽 좌표 x 0..linkW). 기록·집중 마디는 그날 색 바탕에 흰 무늬를 얹은 직사각형 우표이고,
 * 가장자리는 털색 점선 톱니(edge)다. 선물 마디는 털 위에 리본 하나만 달고, 이어진 선물 덩이의 첫 마디에만 단다.
 */
interface LinkPatternProps {
  patternId: PatternId;
  rarity: Rarity;
  /** 우표 바탕(기분 색). null이면 선물 마디 */
  ground: string | null;
  /** 이어진 선물 덩이의 두 번째 마디부터는 리본을 달지 않는다 */
  continuesGift: boolean;
  /** 우표 톱니 색(털색) */
  edge: string;
}

export function LinkPattern(props: LinkPatternProps) {
  const { patternId, rarity, ground, continuesGift, edge } = props;
  // 등급 표시(금빛 테두리)는 그리지 않는다. 예전에 받은 특별 무늬(epic)만 받은 무늬 그대로 그린다
  if (continuesGift) return null;
  const gift = ground === null;
  return (
    <>
      {!gift && rarity !== "epic" && <rect x="3" y={Y + 3} width="34" height="20" fill={ground} stroke={edge} strokeWidth="2" strokeDasharray="0 3.4" strokeLinecap="round" />}
      <Motif patternId={patternId} ink={gift ? GIFT_BOW : "#fff"} />
    </>
  );
}

export const LINK_BODY = { y: Y, height: H, rx: FRAME.linkRadius } as const;
