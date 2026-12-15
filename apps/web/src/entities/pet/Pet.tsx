"use client";

import { cubicBezier, FRAME, frontX, linkX, linkLayout, pinchedJoints, selectionSpan, STRUT, WAIST, waistJoints, waistPath, type LinkSource } from "@fumineko/pet-geometry";
import { MotionDurationBump, MotionEasingSettle } from "@fumineko/tokens";
import { DEFAULT_CHARACTER, type CharacterId, type Mood, type PatternId, type Rarity } from "@fumineko/domain";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { LinkStamp } from "./art";
import type { Expression } from "./expression";
import { INK, paint } from "./art/common";
import { CHARACTER_ART } from "./art/index";
import { HandLine } from "./HandLine";
import { PART, partSelector } from "./parts";
import styles from "./Pet.module.css";
import { applyLayout } from "./layout";
import { usePauseWhenOffscreen } from "./usePauseWhenOffscreen";
import { useReducedMotion } from "./useReducedMotion";

export interface PetLink {
  id: string;
  source: LinkSource;
  patternId: PatternId;
  rarity: Rarity;
  /** 기록 마디의 그날 기분. 마디 우표가 그 기분 우표다 */
  mood?: Mood;
  /** 기록·집중 마디의 바탕 색(CSS 색). 우표 종류에 없는 집중 마디가 쓴다. 선물 마디는 없다 */
  ground?: string;
}

export interface PetProps {
  links: readonly PetLink[];
  /** 함께 지내는 캐릭터. 주지 않으면 후미 */
  character?: CharacterId | undefined;
  /** 가장 최근 기록의 기분 색. 후미의 봉투 봉인과 소바의 목도리가 받는다 */
  moodColor: string;
  /**
   * 마디가 막 늘었을 때의 몸짓. happy는 기뻐한다(뜀, 빠른 꼬리, 꾹꾹이), quiet는 힘든 날이라 차분히 꾹꾹이만 한다.
   * 어느 쪽이든 가장 최근 마디 끝 우표가 다 자란 뒤 한 번 튄다. 얼굴은 expression이 정한다
   */
  mood?: "happy" | "quiet" | null;
  /** 얼굴 표정(아홉 가지 중 하나). 주지 않으면 기본 얼굴. 후미만 바꿔 그린다 */
  expression?: Expression;
  selectedId?: string | null;
  /** 주면 마디를 누르고 화살표로 옮겨 다닐 수 있다 */
  onSelect?: (id: string) => void;
  /** 마디 버튼의 읽기 이름. 번역된 문구를 넘긴다 */
  linkLabel?: (index: number, total: number) => string;
  /** 집중 타이머의 임시 마디(연속값)와 그 위 글자 */
  tempLinks?: number;
  tempLabel?: string;
  /** 놀이 동작용 곡선 자리(PetPlay가 쓴다) */
  bendLayer?: boolean;
  /** 마디 없는 후미가 입은 것(`petWear`). 목에 두른 것은 몸에, 머리에 쓴 것은 머리에 붙어 함께 움직인다 */
  wear?: { neck?: ReactNode; head?: ReactNode };
  className?: string;
}

const { linkW } = FRAME;
/** 새 마디가 자라는 이징. CSS 전환으로 그릴 수 없어 모션 토큰과 같은 곡선을 계산한다 */
const GROW_EASING = cubicBezier(MotionEasingSettle);
/** 허리 이음매 주름선. 갈색 30%, 굵기 1.6이고 띠 위아래에서 6씩 들어온다 */
const SEAM = { opacity: 0.3, width: 1.6, inset: 6 } as const;

/**
 * 허리가 긴 캐릭터 한 마리. 허리는 엉덩이부터 가슴까지 한 몸이고 이음매마다 잘록하며 주름선이 있고,
 * 마디 가운데에 그 마디의 M 우표가 붙는다. 마디 배치·허리 윤곽·선택 범위는 `@fumineko/pet-geometry`가 정한다.
 * 마디가 늘면 왼쪽부터 늘어나 내려앉으며(motion bump, settle) 두 걸음 걷고, 동작 줄이기면 바로 자란다.
 */
export function Pet(props: PetProps) {
  const { links, character = DEFAULT_CHARACTER, moodColor, mood = null, expression = "base", selectedId = null, onSelect, linkLabel, tempLinks = 0, tempLabel = "", bendLayer = false, wear, className } = props;
  const n = links.length;
  const sources = links.map((l) => l.source);
  const bodyLen = n * linkW;
  const at = linkLayout(n);
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const shown = useRef(n);
  const [strut, setStrut] = useState(false);
  const { coat: { base: coat }, ground, waist, Rear, Front, lying, HeadWearLayer } = CHARACTER_ART[character];
  const [top, bottom] = waist;
  const clipId = `pet${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // 다리 길이가 캐릭터마다 달라, 발이 FRAME.feetY에 닿도록 그린 층을 함께 내린다(누르는 영역은 그대로)
  const drop = `translate(0 ${FRAME.feetY - ground})`;

  usePauseWhenOffscreen(svgRef);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const from = shown.current;
    shown.current = n;
    if (!svg || n <= from || reduced) return;
    const start = performance.now();
    const lengthAt = (now: number) => from * linkW + (n - from) * linkW * GROW_EASING(Math.min(1, (now - start) / MotionDurationBump.value));
    let raf = requestAnimationFrame(function step(now) {
      applyLayout(svg, n, lengthAt(now), tempLinks, waist);
      if (now - start < MotionDurationBump.value) raf = requestAnimationFrame(step);
    });
    applyLayout(svg, n, from * linkW, tempLinks, waist);
    setStrut(true);
    const t = setTimeout(() => setStrut(false), STRUT.stepMs * STRUT.steps);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      applyLayout(svg, n, n * linkW, tempLinks, waist);
    };
  }, [n, reduced, tempLinks, waist]);

  const W = frontX(bodyLen, tempLinks) + FRAME.frontW;
  const fx = `translate(${frontX(bodyLen, tempLinks)} 0)`;
  const joints = waistJoints(n);
  const pinched = pinchedJoints(joints);
  const waistH = bottom - top;
  // 집중 임시 관은 가슴 속으로 조금 들어가 이음에 틈이 없다
  const tubeW = tempLinks * linkW < 0.5 ? 0 : tempLinks * linkW + WAIST.frontInset;

  const bodies = (ol: boolean): ReactNode => (
    <>
      <path data-part={PART.waist} className={styles.linkBody} d={waistPath(joints, top, bottom)} {...paint(ol, coat)} />
      <rect y={top} height={waistH} x={frontX(bodyLen)} width={tubeW} {...paint(ol, coat)} />
    </>
  );

  const sel = selectedId ? links.findIndex((l) => l.id === selectedId) : -1;
  const span = sel >= 0 ? selectionSpan(sources, sel) : null;
  // 사용자가 옮기기 전에는 Tab이 가장 최근 마디로 들어간다
  const [focusK, setFocusK] = useState<number | null>(null);
  const roving = Math.min(Math.max(0, focusK ?? n - 1), n - 1);
  const onKey = (e: KeyboardEvent<SVGRectElement>, k: number) => {
    const to = e.key === "ArrowLeft" ? k - 1 : e.key === "ArrowRight" ? k + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to !== null) {
      e.preventDefault();
      const next = Math.min(n - 1, Math.max(0, to));
      setFocusK(next);
      svgRef.current?.querySelector<SVGRectElement>(partSelector(PART.hit, next))?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const id = links[k]?.id;
      if (id) onSelect?.(id);
    }
  };

  const rootClass = [styles.pet, mood && styles[mood], strut && styles.strut, className].filter(Boolean).join(" ");

  return (
    <svg ref={svgRef} className={rootClass} width={W} height={FRAME.height} viewBox={`0 0 ${W} ${FRAME.height}`} role="group" data-character={character}>
      <HandLine>
        <g data-layer="outline" transform={drop}>
          <Rear ol moodColor={moodColor} clipId={clipId} />
          {bodies(true)}
          {bendLayer && <path data-part={PART.bend} className={styles.bendPath} fill="none" stroke={INK} strokeWidth={waistH + 4.6} strokeLinejoin="round" />}
          <g data-part={PART.front} transform={fx}>
            <Front ol moodColor={moodColor} clipId={clipId} expression={expression} />
          </g>
        </g>
        <g data-layer="fill" transform={drop}>
          <Rear ol={false} moodColor={moodColor} clipId={clipId} />
          {bodies(false)}
          {bendLayer && <path data-part={PART.bend} className={styles.bendPath} fill="none" stroke={coat} strokeWidth={waistH} strokeLinejoin="round" />}
          <g>
            {joints.map((x, k) => (
              <line
                key={k}
                data-part={PART.seam}
                data-k={k}
                className={styles.seam}
                x1={x}
                x2={x}
                y1={top + SEAM.inset}
                y2={bottom - SEAM.inset}
                stroke={INK}
                strokeOpacity={SEAM.opacity}
                strokeWidth={SEAM.width}
                strokeLinecap="round"
                style={pinched[k] ? undefined : { opacity: 0 }}
              />
            ))}
          </g>
          <g data-part={PART.patterns}>
            {links.map((l, k) => (
              <g key={l.id} data-part={PART.pattern} data-k={k} transform={`translate(${at[k]?.x ?? 0} 0)`}>
                <LinkStamp source={l.source} patternId={l.patternId} rarity={l.rarity} mood={l.mood} ground={l.ground} top={top} bottom={bottom} sticker={lying ? k : undefined} />
              </g>
            ))}
            {bendLayer && <path data-part={PART.bendTop} className={styles.bendPath} fill="none" stroke={INK} strokeWidth={waistH + 4.6} strokeLinejoin="round" />}
            {bendLayer && <path data-part={PART.bendTop} className={styles.bendPath} fill="none" stroke={coat} strokeWidth={waistH} strokeLinejoin="round" />}
          </g>
          <g data-part={PART.front} transform={fx}>
            <Front ol={false} moodColor={moodColor} clipId={clipId} expression={expression} />
          </g>
        </g>
      </HandLine>
      {/* 옷은 마디 없는 짧은 후미만 입는다 */}
      {n === 0 && wear?.neck}
      {HeadWearLayer && n === 0 && (
        <g transform={drop}>
          <g transform={fx}>
            {/* 옷은 그림 전체 좌표로 그려져 있어 앞몸 자리만큼 되돌린다 */}
            <HeadWearLayer>{wear?.head && <g transform={`translate(${-frontX(0)} ${ground - FRAME.feetY})`}>{wear.head}</g>}</HeadWearLayer>
          </g>
        </g>
      )}
      {span && (
        <rect
          transform={drop}
          x={linkX(span.from) + 2}
          y={top + 2}
          width={(span.to - span.from + 1) * linkW - 4}
          height={waistH - 4}
          rx="7"
          fill="#fff"
          opacity=".28"
          pointerEvents="none"
        />
      )}
      {tubeW > 0 && (
        <g pointerEvents="none" transform={drop}>
          <rect x={frontX(bodyLen)} y={top - 3} width={tempLinks * linkW} height={waistH + 6} rx="3" fill="var(--color-canvas)" fillOpacity=".55" stroke="#fff" strokeOpacity=".8" strokeDasharray="4 4" />
          {tempLinks * linkW > 26 && (
            <text className={styles.tempText} x={frontX(bodyLen) + Math.max((tempLinks * linkW) / 2, tempLinks * linkW - 44)} y={top - 10} textAnchor="middle">
              {tempLabel}
            </text>
          )}
        </g>
      )}
      {onSelect && (
        <g>
          {links.map((l, k) => (
            <rect
              key={l.id}
              data-part={PART.hit}
              data-k={k}
              className={styles.hit}
              x={linkX(k)}
              y={FRAME.hitTop}
              width={linkW}
              height={FRAME.height - FRAME.hitTop}
              fill="transparent"
              role="button"
              tabIndex={k === roving ? 0 : -1}
              aria-label={linkLabel?.(k, n)}
              aria-pressed={l.id === selectedId}
              onClick={() => onSelect(l.id)}
              onFocus={() => setFocusK(k)}
              onKeyDown={(e) => onKey(e, k)}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
