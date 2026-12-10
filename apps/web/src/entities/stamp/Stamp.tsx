import type { DayCell, Mood } from "@fumineko/domain";
import type { CSSProperties, ReactNode } from "react";
import styles from "./Stamp.module.css";

export type StampKind = Mood | "rest" | "gift";
export type StampSize = "L" | "M" | "S";
/** Stamp가 그리는 것: 우표 종류와, 아직 우표가 붙지 않은 빈 우표 틀 */
export type StampFace = StampKind | "empty";

/** 크기마다 안쪽 사각 점선의 굵기(px). 대시 길이와 간격의 기준도 이 값이다(변마다 정수 개가 맞게 늘이거나 줄인다). S는 작아서 무늬를 그리지 않는다 */
export const STAMP_DASH: Record<StampSize, number> = { L: 3, M: 2, S: 1 };

const GROUND: Record<StampKind, string> = {
  1: "var(--color-mood-1)",
  2: "var(--color-mood-2)",
  3: "var(--color-mood-3)",
  4: "var(--color-mood-4)",
  5: "var(--color-mood-5)",
  rest: "var(--color-rest-stamp)",
  gift: "var(--color-gift)",
};

/** 무늬는 40×26 틀에 그린다(Figma 우표 컴포넌트의 무늬 틀). 선 무늬는 굵기 2, 나머지는 면이다. 쉼 우표의 달은 틀 가운데(20, 13)에 놓인다 */
const LINE = { fill: "none", stroke: "var(--color-stamp-mark)", strokeWidth: 2, strokeLinecap: "round" } as const;
const MARKS: Record<StampKind, ReactNode> = {
  1: (
    <path
      {...LINE}
      d="M10 10.5C12.2 8.63 14.4 8.63 16.6 10.5C18.8 12.37 21 12.37 23.2 10.5C25.4 8.63 27.6 8.63 29.8 10.5M10 16.2C12.2 14.33 14.4 14.33 16.6 16.2C18.8 18.07 21 18.07 23.2 16.2C25.4 14.33 27.6 14.33 29.8 16.2"
    />
  ),
  2: (
    <>
      <circle cx="13.5" cy="9.8" r="2.5" />
      <circle cx="26.5" cy="9.8" r="2.5" />
      <circle cx="20" cy="17" r="2.5" />
    </>
  ),
  3: (
    <>
      <rect x="10" y="8.4" width="20" height="3.2" rx="1.6" />
      <rect x="10" y="14.6" width="20" height="3.2" rx="1.6" />
    </>
  ),
  4: <path {...LINE} strokeLinejoin="round" d="M10.5 9.2L13.6 12.3L16.7 9.2L19.8 12.3L22.9 9.2L26 12.3L29.1 9.2M10.5 15.2L13.6 18.3L16.7 15.2L19.8 18.3L22.9 15.2L26 18.3L29.1 15.2" />,
  5: <path d="M14.5 10.2C12.7 7.5 9.1 9.3 10.9 12L14.5 15.6L18.1 12C19.9 9.3 16.3 7.5 14.5 10.2ZM25.5 10.2C23.7 7.5 20.1 9.3 21.9 12L25.5 15.6L29.1 12C30.9 9.3 27.3 7.5 25.5 10.2Z" />,
  rest: <path d="M18.73 6.49A6.6 6.6 0 1 0 26.35 15.43A5.9 5.9 0 0 1 18.73 6.49Z" />,
  gift: (
    <>
      <path
        {...LINE}
        strokeWidth={1.9}
        strokeLinejoin="round"
        d="M20 12.6C17.6 8.6 12.6 8.2 12.8 11.6C13 14.6 17.4 14.4 20 12.6ZM20 12.6C22.4 8.6 27.4 8.2 27.2 11.6C27 14.6 22.6 14.4 20 12.6ZM19 13.6L16.4 18.6M21 13.6L23.6 18.6"
      />
      <circle cx="20" cy="12.6" r="1.6" />
    </>
  ),
};

/**
 * 종이 위 우표의 가장자리 톱니 색: 우표가 놓인 종이색이라 종이에 뚫린 톱니처럼 보인다.
 * 화면 바탕이 기본이고, 바탕이 다른 상자(크림 카드, 편지 시트)는 --stamp-paper에 그 바탕 토큰을 준다
 */
export const PAPER_EDGE = "var(--stamp-paper, var(--color-bg))";
/** 후미 허리 띠 우표의 톱니 색: 흰 무대 위 몸에 붙어 흰 점선이 마디를 가른다 */
export const BODY_EDGE = "var(--color-stamp-mark)";

/**
 * 빈 우표 틀 M의 모양(Figma "다가올 날 우표 틀" 157:13128, 23.56×28.27).
 * 흰 우표 판의 톱니(깊이 notch, 너비 tooth)를 굵기 edgeWidth 외곽선이 두르고, inset 안쪽에 굵기 innerWidth, 대시와 간격 innerDash인 점선 네모가 돈다
 */
export const EMPTY_FRAME = { width: 23.56, height: 28.27, notch: 1.5, tooth: 1.98, edgeWidth: 0.94, inset: 3.58, innerWidth: 0.75, innerDash: 1.5 } as const;

/** 빈 틀 L과 S는 M의 모든 값에 이 배율을 곱한다(우표 점선 굵기 L 3, M 2, S 1과 같은 비율) */
export const EMPTY_FRAME_SCALE: Record<StampSize, number> = { L: 1.5, M: 1, S: 0.5 };

/** 그림 좌표는 소수 셋째 자리까지 쓴다 */
const round = (n: number) => Math.round(n * 1000) / 1000;

/** 한 변의 톱니 자리: 양 끝 여백을 똑같이 두고 너비 tooth 톱니와 같은 너비 틈을 번갈아 놓는다 */
function teethAlong(length: number, notch: number, tooth: number): number[] {
  const span = length - notch * 2;
  const count = Math.floor((span + tooth) / (tooth * 2));
  const margin = (span - (count * 2 - 1) * tooth) / 2;
  return Array.from({ length: count }, (_, i) => notch + margin + i * tooth * 2);
}

/** 우표 판 테두리: notch만큼 들어간 사각형에서 톱니가 바깥 끝까지 나온다. 왼쪽 위에서 시계 방향으로 돈다 */
export function emptyFramePath(width: number, height: number, notch: number, tooth: number): string {
  const xs = teethAlong(width, notch, tooth);
  const ys = teethAlong(height, notch, tooth);
  const [right, bottom] = [width - notch, height - notch];
  const top = xs.flatMap((x): [number, number][] => [
    [x, notch],
    [x, 0],
    [x + tooth, 0],
    [x + tooth, notch],
  ]);
  const rightSide = ys.flatMap((y): [number, number][] => [
    [right, y],
    [width, y],
    [width, y + tooth],
    [right, y + tooth],
  ]);
  const bottomSide = [...xs].reverse().flatMap((x): [number, number][] => [
    [x + tooth, bottom],
    [x + tooth, height],
    [x, height],
    [x, bottom],
  ]);
  const leftSide = [...ys].reverse().flatMap((y): [number, number][] => [
    [notch, y + tooth],
    [0, y + tooth],
    [0, y],
    [notch, y],
  ]);
  const points: [number, number][] = [[notch, notch], ...top, [right, notch], ...rightSide, [right, bottom], ...bottomSide, [notch, bottom], ...leftSide];
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}

/**
 * 빈 우표 틀 그림(톱니 판과 안쪽 점선 네모). 화면에서는 쓰는 곳의 상자에 늘이고(width·height 없이),
 * 카드처럼 이미지로 옮길 때는 width·height를 주어 크기를 정한다. 선 굵기와 점선은 늘이지 않아(non-scaling-stroke) Figma의 굵기 그대로 보인다
 */
export function EmptyFrameSvg({ size, className, width: boxWidth, height: boxHeight }: { size: StampSize; className?: string | undefined; width?: number; height?: number }) {
  const k = EMPTY_FRAME_SCALE[size];
  const { width, height, notch, tooth, edgeWidth, inset, innerWidth, innerDash } = EMPTY_FRAME;
  const [frameWidth, frameHeight, frameInset] = [round(width * k), round(height * k), round(inset * k)];
  return (
    <svg className={className} width={boxWidth} height={boxHeight} viewBox={`0 0 ${frameWidth} ${frameHeight}`} preserveAspectRatio="none">
      <path
        d={emptyFramePath(frameWidth, frameHeight, notch * k, tooth * k)}
        fill="var(--color-stamp-empty-ground)"
        stroke="var(--color-stamp-empty-edge)"
        strokeWidth={edgeWidth * k}
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x={frameInset}
        y={frameInset}
        width={frameWidth - frameInset * 2}
        height={frameHeight - frameInset * 2}
        fill="none"
        stroke="var(--color-stamp-empty-dash)"
        strokeWidth={innerWidth * k}
        strokeDasharray={`${innerDash * k} ${innerDash * k}`}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * 빈 우표 틀: 아직 우표가 붙지 않은 자리(오지 않은 날, 기록 전 오늘). 크기는 쓰는 곳의 클래스가 정하므로 그림을 그 상자에 늘인다. 날짜 숫자는 그림 위에 얹힌다
 */
function EmptyStamp({ size, className, children }: { size: StampSize; className?: string | undefined; children?: ReactNode }) {
  return (
    <span className={className ? `${styles.stamp} ${className}` : styles.stamp} data-stamp="empty" data-size={size} aria-hidden="true">
      <EmptyFrameSvg size={size} className={styles.frame} />
      {children}
    </span>
  );
}

/**
 * 달력 하루 칸에 붙는 우표. 기록한 날은 기분 우표, 쉰 날(지나간 빈 날 포함)은 달 우표, 다가올 날과 기록 전 오늘은 빈 우표 틀,
 * 후미가 오기 전 날은 우표가 없다(null). 화면 담장 달력과 달력 공유 카드가 함께 쓴다
 */
export function dayStampFace(cell: DayCell): Mood | "rest" | "empty" | null {
  if (cell.state === "recorded") return cell.mood;
  if (cell.state === "rested") return "rest";
  if (cell.state === "future" || cell.state === "today") return "empty";
  return null;
}

interface StampProps {
  kind: StampFace;
  size: StampSize;
  /** 우표의 폭과 높이는 쓰는 곳의 클래스가 정한다 */
  className?: string | undefined;
  /** 무늬 자리. 날짜 숫자를 얹는 달력 칸은 아래, 주간 우표 줄은 오른쪽에 둔다 */
  markAt?: "center" | "bottom" | "end";
  /** 날짜 숫자처럼 우표 위에 얹는 것 */
  children?: ReactNode;
}

/**
 * 종이 위에 놓는 우표 하나. 색 면의 가장자리 안쪽에 종이색 사각 점선 톱니가 돌고, L과 M은 가운데에 흰 무늬가 있다.
 * 기분 우표는 기분 색, 쉼 우표는 흰 달, 선물 우표는 흰 선 리본이다. 빈 우표 틀은 EmptyStamp가 그린다.
 * 꾸밈이라 이름은 쓰는 곳이 붙인다
 */
export function Stamp({ kind, size, className, markAt = "center", children }: StampProps) {
  if (kind === "empty")
    return (
      <EmptyStamp size={size} className={className}>
        {children}
      </EmptyStamp>
    );
  const style = { "--stamp-ground": GROUND[kind], "--stamp-edge": PAPER_EDGE, "--stamp-dash": `${STAMP_DASH[size]}px` } as CSSProperties;
  return (
    <span className={className ? `${styles.stamp} ${className}` : styles.stamp} style={style} data-stamp={kind} data-size={size} aria-hidden="true">
      {size !== "S" && (
        <svg className={styles.mark} data-at={markAt} viewBox="0 0 40 26" fill="var(--color-stamp-mark)">
          {MARKS[kind]}
        </svg>
      )}
      {children}
    </span>
  );
}

/**
 * 우표 상자 안쪽 톱니 대시들(상자 왼쪽 위 기준 사각형). Figma 안쪽 정렬 점선, Stamp.module.css의 round 반복과 같다:
 * 변마다 주기(기준 dash * 2)를 변 길이에 정수 개가 맞게 늘이거나 줄이고, 양 끝 모서리에 반 대시, 그 사이 주기마다 가운데 맞춘 대시를 둔다.
 * 굵기는 dash라 모서리는 두 변의 반 대시가 만나는 ㄱ자다. 돌려주는 순서는 위 변, 아래 변, 왼쪽 변, 오른쪽 변이다
 */
export function stampEdgeDashes(width: number, height: number, dash: number): { x: number; y: number; w: number; h: number }[] {
  const along = (length: number) => {
    const count = Math.max(1, Math.round(length / (dash * 2)));
    const period = length / count;
    // 대시 가운데는 주기마다(0, period, …, length) count + 1곳이고, 양 끝 둘은 상자 밖 절반이 잘려 모서리 반 대시가 된다
    const halfDash = period / 4;
    return Array.from({ length: count + 1 }, (_, k) => {
      const from = Math.max(0, period * k - halfDash);
      return [from, Math.min(length, period * k + halfDash) - from] as const;
    });
  };
  const across = along(width);
  const down = along(height);
  return [
    ...across.map(([at, len]) => ({ x: at, y: 0, w: len, h: dash })),
    ...across.map(([at, len]) => ({ x: at, y: height - dash, w: len, h: dash })),
    ...down.map(([at, len]) => ({ x: 0, y: at, w: dash, h: len })),
    ...down.map(([at, len]) => ({ x: width - dash, y: at, w: dash, h: len })),
  ];
}

/** SVG 경로 좌표를 소수 셋째 자리까지만 쓴다 */
const roundPx = (n: number) => Math.round(n * 1000) / 1000;

/** 무늬 틀은 우표 폭의 112%이고 40:26 비율로 세로 가운데에 놓인다(Stamp.module.css의 .mark와 같다) */
const MARK_SCALE = 1.12;

interface SvgStampBox {
  size: StampSize;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 가장자리 톱니 색. 기본은 종이 위 우표(PAPER_EDGE)이고, 후미 허리 띠는 BODY_EDGE를 준다 */
  edge?: string;
}

/**
 * SVG 그림 안에 붙이는 우표 틀(색 면과 사각 점선 톱니). 우표 종류에 없는 바탕(집중 마디)도 같은 틀에 그린다.
 * 색은 속성에 토큰 변수로 쓴다. 이미지로 옮기는 그림(후미 몸)은 톱니도 토큰 하나(BODY_EDGE)라 저장할 때 실제 색으로 바뀐다
 */
export function SvgStampFrame({ ground, size, x, y, width, height, edge = PAPER_EDGE, children }: SvgStampBox & { ground: string; children?: ReactNode }) {
  const dash = STAMP_DASH[size];
  const edgePath = stampEdgeDashes(width, height, dash)
    .map((r) => `M${roundPx(x + r.x)} ${roundPx(y + r.y)}h${roundPx(r.w)}v${roundPx(r.h)}h${roundPx(-r.w)}z`)
    .join("");
  return (
    <g data-stamp-frame={size}>
      <rect x={x} y={y} width={width} height={height} fill={ground} />
      <path data-part="edge" fill={edge} d={edgePath} />
      {children}
    </g>
  );
}

/** SVG 그림 안에 붙이는 우표. 모양과 무늬는 Stamp와 같고 무늬는 가운데에 둔다 */
export function SvgStamp({ kind, ...box }: SvgStampBox & { kind: StampKind }) {
  const markW = box.width * MARK_SCALE;
  const markH = (markW * 26) / 40;
  return (
    <g data-stamp={kind} data-size={box.size}>
      <SvgStampFrame ground={GROUND[kind]} {...box}>
        {box.size !== "S" && (
          <svg x={box.x - (markW - box.width) / 2} y={box.y + (box.height - markH) / 2} width={markW} height={markH} viewBox="0 0 40 26" fill="var(--color-stamp-mark)">
            {MARKS[kind]}
          </svg>
        )}
      </SvgStampFrame>
    </g>
  );
}
