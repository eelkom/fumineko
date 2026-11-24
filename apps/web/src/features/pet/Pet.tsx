"use client";

import { FRAME, frontX, giftJoint, linkX, linkLayout, seamIndices, selectionSpan, springStep, STRUT, type LinkSource } from "@nobinobi/pet-geometry";
import type { PatternId, Rarity } from "@nobinobi/domain";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { COAT, Front, INK, LINK_BODY, LinkPattern, paint, Rear, Scarf } from "./art";
import { PART, partSelector } from "./parts";
import styles from "./Pet.module.css";
import { applyLayout } from "./layout";
import { useReducedMotion } from "./useReducedMotion";

export interface PetLink {
  id: string;
  source: LinkSource;
  patternId: PatternId;
  rarity: Rarity;
  /** 기록·집중 마디의 천 조각 색(CSS 색). 선물 마디는 없다 */
  ground?: string;
}

export interface PetProps {
  links: readonly PetLink[];
  /** 목도리 색. 가장 최근 기록의 기분 색 */
  scarfColor: string;
  mood?: "happy" | "sad" | null;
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
  className?: string;
}

const { linkW, linkOverlap, bodyY, bodyH } = FRAME;

/**
 * 허리가 긴 캐릭터 한 마리. 마디 배치·이음선·선물 덩이·선택 범위는 `@nobinobi/pet-geometry`가 정한다.
 * 마디가 늘면 스프링으로 자라며 두 걸음 걷고, 동작 줄이기면 바로 자란다.
 */
export function Pet(props: PetProps) {
  const { links, scarfColor, mood = null, selectedId = null, onSelect, linkLabel, tempLinks = 0, tempLabel = "", bendLayer = false, className } = props;
  const n = links.length;
  const sources = links.map((l) => l.source);
  const bodyLen = n * linkW;
  const at = linkLayout(n);
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const shown = useRef(n);
  const [strut, setStrut] = useState(false);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const from = shown.current;
    shown.current = n;
    if (!svg || n <= from || reduced) return;
    let s = { pos: from * linkW, vel: 0 };
    let last = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const next = springStep(s, n * linkW, (now - last) / 1000);
      last = now;
      s = next;
      applyLayout(svg, n, next.pos, tempLinks);
      if (!next.done) raf = requestAnimationFrame(step);
    });
    applyLayout(svg, n, s.pos, tempLinks);
    setStrut(true);
    const t = setTimeout(() => setStrut(false), STRUT.stepMs * STRUT.steps);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      applyLayout(svg, n, n * linkW, tempLinks);
    };
  }, [n, reduced, tempLinks]);

  const W = frontX(bodyLen, tempLinks) + FRAME.frontW;
  const fx = `translate(${frontX(bodyLen, tempLinks)} 0)`;
  const tubeX = frontX(bodyLen) - linkOverlap;
  const tubeW = tempLinks * linkW < 0.5 ? 0 : tempLinks * linkW + linkOverlap * 2;

  const bodies = (ol: boolean): ReactNode => (
    <>
      {at.map(({ x, w }, k) => (
        <rect key={links[k]?.id} data-part={PART.link} data-k={k} className={styles.linkBody} {...LINK_BODY} x={x - linkOverlap} width={w + linkOverlap * 2} {...paint(ol, COAT.base)} />
      ))}
      {at.map(({ x }, k) =>
        giftJoint(sources, k) ? <rect key={`b${k}`} data-part={PART.bridge} className={styles.bridge} x={x - 8} y={bodyY} width="16" height={bodyH} {...paint(ol, COAT.base)} /> : null,
      )}
      <rect y={bodyY} height={bodyH} rx={LINK_BODY.rx} x={tubeX} width={tubeW} {...paint(ol, COAT.base)} />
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
    <svg ref={svgRef} className={rootClass} width={W} height={FRAME.height} viewBox={`0 0 ${W} ${FRAME.height}`} role="group">
      <g data-layer="outline">
        <Rear ol />
        {bodies(true)}
        {bendLayer && <path data-part={PART.bend} className={styles.bendPath} fill="none" stroke={INK} strokeWidth={bodyH + 4.6} strokeLinejoin="round" />}
        <g data-part={PART.front} transform={fx}>
          <Front ol />
        </g>
      </g>
      <g data-layer="fill">
        <Rear ol={false} />
        {bodies(false)}
        {bendLayer && <path data-part={PART.bend} className={styles.bendPath} fill="none" stroke={COAT.base} strokeWidth={bodyH} strokeLinejoin="round" />}
        <g>
          {seamIndices(sources).map((k) => {
            const x = at[k]?.x ?? 0;
            return <line key={k} data-part={PART.seam} data-k={k} className={styles.seam} x1={x} x2={x} y1={bodyY + 6} y2={bodyY + bodyH - 5} stroke={INK} strokeOpacity=".28" strokeWidth="1.6" strokeLinecap="round" />;
          })}
        </g>
        <g data-part={PART.patterns}>
          {links.map((l, k) => (
            <g key={l.id} data-part={PART.pattern} data-k={k} transform={`translate(${at[k]?.x ?? 0} 0)`}>
              <LinkPattern patternId={l.patternId} rarity={l.rarity} ground={l.source === "gift" ? null : (l.ground ?? null)} continuesGift={giftJoint(sources, k)} />
            </g>
          ))}
          {bendLayer && <path data-part={PART.bendTop} className={styles.bendPath} fill="none" stroke={INK} strokeWidth={bodyH + 4.6} strokeLinejoin="round" />}
          {bendLayer && <path data-part={PART.bendTop} className={styles.bendPath} fill="none" stroke={COAT.base} strokeWidth={bodyH} strokeLinejoin="round" />}
        </g>
        <g data-part={PART.front} transform={fx}>
          <Front ol={false} />
          <Scarf color={scarfColor} />
        </g>
      </g>
      {span && (
        <rect
          x={linkX(span.from) + 2}
          y={bodyY + 2}
          width={(span.to - span.from + 1) * linkW - 4}
          height={bodyH - 4}
          rx="7"
          fill="#fff"
          opacity=".28"
          pointerEvents="none"
        />
      )}
      {tubeW > 0 && (
        <g pointerEvents="none">
          <rect x={frontX(bodyLen)} y={bodyY - 3} width={tempLinks * linkW} height={bodyH + 6} rx="3" fill="var(--color-canvas)" fillOpacity=".55" stroke="#fff" strokeOpacity=".8" strokeDasharray="4 4" />
          {tempLinks * linkW > 26 && (
            <text className={styles.tempText} x={frontX(bodyLen) + Math.max((tempLinks * linkW) / 2, tempLinks * linkW - 44)} y={bodyY - 10} textAnchor="middle">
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
