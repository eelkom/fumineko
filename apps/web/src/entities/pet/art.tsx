import { MOOD_PATTERNS, MOODS, type Mood, type PatternId, type Rarity } from "@fumineko/domain";
import { FRAME } from "@fumineko/pet-geometry";
import { BODY_EDGE, SvgStamp, SvgStampFrame } from "@/entities/stamp/Stamp";
import { linkColor } from "@/shared/lib/colors";
import { GOLD } from "./art/common";

/** 마디 우표와 무늬. 캐릭터 몸은 `art/`에 캐릭터마다 있고, 마디 우표는 넷이 함께 쓴다. */
const { bodyY: Y } = FRAME;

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
    case "ribbon":
      // 선물 마디는 선물 우표(SvgStamp)로 그린다
      return null;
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

/** 마디 무늬로 그날 기분을 찾는다. 기록 마디의 무늬는 그날 기분이 정하므로 기록이 지워져도 무늬로 기분 우표를 고른다 */
const moodOfPattern = (patternId: PatternId): Mood | undefined => MOODS.find((m) => MOOD_PATTERNS[m] === patternId);

/** 마디 우표 종류. 선물 마디는 선물 우표, 기록 마디는 그날 기분 우표이고, 우표 종류에 없는 집중 마디는 없다 */
function stampKindOf(source: LinkStampProps["source"], patternId: PatternId, mood: Mood | undefined) {
  if (source === "gift") return "gift" as const;
  if (source === "daily_entry") return mood ?? moodOfPattern(patternId);
  return undefined;
}

/** 마디 가운데에 붙는 M 우표의 크기(design-system.md 2절 후미 몸 35×21.6) */
export const LINK_STAMP = { w: 35, h: 21.6 } as const;

interface LinkStampProps {
  source: "gift" | "daily_entry" | "focus_timer";
  patternId: PatternId;
  rarity: Rarity;
  /** 그날 기분. 기록 마디만 있다 */
  mood?: Mood | undefined;
  /** 우표 종류에 없는 바탕(집중 색) */
  ground?: string | undefined;
  /** 허리 띠의 위아래 y. 우표는 그 가운데에 붙는다 */
  top: number;
  bottom: number;
  /** 누운 몸이면 마디 번호. 작은 스티커로 삐뚤게 붙인다 */
  sticker?: number | undefined;
}

/**
 * 마디 하나의 우표(마디 안쪽 좌표 x 0..linkW). 기록 마디는 그날 기분 우표, 선물 마디는 선물 우표다.
 * 우표 종류에 없는 집중 마디는 같은 틀에 집중 색과 지그재그를, 예전에 받은 특별 무늬는 받은 그대로 그린다.
 */
/** 누운 몸 위 스티커 우표의 크기(허리 띠 우표에 대한 배율) */
const STICKER_SCALE = 0.68;

export function LinkStamp({ source, patternId, rarity, mood, ground, top, bottom, sticker }: LinkStampProps) {
  // 등급 표시(금빛 테두리)는 그리지 않는다. 예전에 받은 특별 무늬(epic)만 받은 무늬 그대로 그린다
  if (rarity === "epic") return <Motif patternId={patternId} ink="#fff" />;
  // 허리 띠 우표만 흰 톱니다
  const box = { size: "M" as const, x: (FRAME.linkW - LINK_STAMP.w) / 2, y: (top + bottom - LINK_STAMP.h) / 2, width: LINK_STAMP.w, height: LINK_STAMP.h, edge: BODY_EDGE };
  const kind = stampKindOf(source, patternId, mood);
  const stamp = kind ? (
    <SvgStamp kind={kind} {...box} />
  ) : (
    <SvgStampFrame ground={ground ?? linkColor("focus")} {...box}>
      <Motif patternId={patternId} ink="#fff" />
    </SvgStampFrame>
  );
  if (sticker === undefined) return stamp;
  // 누운 흰 몸 위에는 작은 스티커가 마디마다 -3, 0, 3도로 돌아가며 삐뚤게 붙는다
  const cx = FRAME.linkW / 2;
  const cy = (top + bottom) / 2;
  return <g transform={`translate(${cx} ${cy}) rotate(${(sticker % 3) * 3 - 3}) scale(${STICKER_SCALE}) translate(${-cx} ${-cy})`}>{stamp}</g>;
}
