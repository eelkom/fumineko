import type { Mood } from "@fumineko/domain";
import type { CSSProperties, ReactNode } from "react";
import styles from "./Stamp.module.css";

export type StampKind = Mood | "rest" | "gift";
export type StampSize = "L" | "M" | "S";
/** Stamp가 그리는 것: 우표 종류와, 아직 우표가 붙지 않은 빈 우표 틀 */
export type StampFace = StampKind | "empty";

type StampVars = Record<`--stamp-${string}`, string>;

/** 크기마다 안쪽 사각 점선의 굵기(px). 대시 길이와 간격도 이 값이다. S는 작아서 무늬를 그리지 않는다 */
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
  1: <path {...LINE} d="M10 10.5C12.2 8.63 14.4 8.63 16.6 10.5C18.8 12.37 21 12.37 23.2 10.5C25.4 8.63 27.6 8.63 29.8 10.5M10 16.2C12.2 14.33 14.4 14.33 16.6 16.2C18.8 18.07 21 18.07 23.2 16.2C25.4 14.33 27.6 14.33 29.8 16.2" />,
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
      <path {...LINE} strokeWidth={1.9} strokeLinejoin="round" d="M20 12.6C17.6 8.6 12.6 8.2 12.8 11.6C13 14.6 17.4 14.4 20 12.6ZM20 12.6C22.4 8.6 27.4 8.2 27.2 11.6C27 14.6 22.6 14.4 20 12.6ZM19 13.6L16.4 18.6M21 13.6L23.6 18.6" />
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

/** 빈 우표 틀: 아직 우표가 붙지 않은 자리(오지 않은 날, 기록 전 오늘). 흰 바탕에 가장자리 톱니만 옅게 남고 안쪽에 점선 네모가 돈다 */
const EMPTY_STYLE: StampVars = { "--stamp-ground": "var(--color-stamp-empty-ground)", "--stamp-edge": "var(--color-stamp-empty-edge)", "--stamp-inner": "var(--color-stamp-empty-dash)" };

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
 * 기분 우표는 기분 색, 쉼 우표는 흰 달, 선물 우표는 흰 선 리본이다. 빈 우표 틀은 흰 바탕에 같은 가장자리 톱니를 옅은 색으로 그린다.
 * 꾸밈이라 이름은 쓰는 곳이 붙인다
 */
export function Stamp({ kind, size, className, markAt = "center", children }: StampProps) {
  const dash = `${STAMP_DASH[size]}px`;
  const colors: StampVars = kind === "empty" ? EMPTY_STYLE : { "--stamp-ground": GROUND[kind], "--stamp-edge": PAPER_EDGE };
  const style = { ...colors, "--stamp-dash": dash } as CSSProperties;
  return (
    <span className={className ? `${styles.stamp} ${className}` : styles.stamp} style={style} data-stamp={kind} data-size={size} aria-hidden="true">
      {kind !== "empty" && size !== "S" && (
        <svg className={styles.mark} data-at={markAt} viewBox="0 0 40 26" fill="var(--color-stamp-mark)">
          {MARKS[kind]}
        </svg>
      )}
      {children}
    </span>
  );
}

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
  return (
    <g data-stamp-frame={size}>
      <rect x={x} y={y} width={width} height={height} fill={ground} />
      <rect x={x + dash / 2} y={y + dash / 2} width={width - dash} height={height - dash} fill="none" stroke={edge} strokeWidth={dash} strokeDasharray={`${dash} ${dash}`} />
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
