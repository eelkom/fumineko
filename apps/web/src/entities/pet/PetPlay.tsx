"use client";

import { bendFrame, BODY_CY, FRAME, linkX, MOVE_MS, moveEnvelope, REDUCED_MOVE_MS, SETTLE_MS, stillFrame, WALK, type BendFrame, type Move } from "@fumineko/pet-geometry";
import type { CharacterId } from "@fumineko/domain";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ALLEY_GROUND_INSET, bandTopInset, SkyAlley, STAGE_FEET_INSET } from "./Alley";
import { Pet, type PetLink } from "./Pet";
import { PART, partSelector } from "./parts";
import styles from "./Pet.module.css";
import { useReducedMotion } from "./useReducedMotion";

export interface PetPlayProps {
  links: readonly PetLink[];
  character?: CharacterId | undefined;
  moodColor: string;
  /** 지금 할 동작. null이면 제자리 걷기 */
  move: Move | null;
  /** 동작이 끝나 다시 걸을 때 */
  onMoveEnd?: () => void;
}

/** 놀기 무대 높이. 흰 종이에 오늘 화면과 같은 골목(우체통 없음)을 깐다 */
export const PLAY_STAGE_HEIGHT = 178;
/** 놀기 무대에서 캐릭터를 줄이는 범위. 허리가 길어도 이보다 작게 줄이지 않는다(시안 16) */
export const PLAY_SCALE = { max: 0.7, min: 0.62 } as const;
/** 무대 양옆에 남기는 틈 */
const STAGE_SIDE = 24;

/**
 * 놀기 무대의 캐릭터 배율과 넘침. 무대 폭에 맞춰 줄이되 PLAY_SCALE.min 아래로는 줄이지 않는다.
 * 그만큼 줄여도 무대보다 길면 overflow가 참이고, 머리 쪽을 오른쪽에 붙여 꼬리 쪽이 무대 밖으로 이어진다
 */
export function playScale(stageWidth: number, petWidth: number): { scale: number; overflow: boolean } {
  const fit = Math.min(PLAY_SCALE.max, (stageWidth - STAGE_SIDE) / petWidth);
  return fit < PLAY_SCALE.min ? { scale: PLAY_SCALE.min, overflow: true } : { scale: fit, overflow: false };
}

/** 프레임 하나를 SVG에 옮겨 적는다. 계산은 모두 pet-geometry가 한다 */
function paintFrame(svg: SVGSVGElement, f: BendFrame | null) {
  svg.querySelectorAll<SVGPathElement>(partSelector(PART.bend)).forEach((p) => p.setAttribute("d", f?.path ?? ""));
  const tops = [...svg.querySelectorAll<SVGPathElement>(partSelector(PART.bendTop))];
  tops.forEach((p) => p.setAttribute("d", f?.topPath ?? ""));
  const group = svg.querySelector(partSelector(PART.patterns));
  const pats = [...svg.querySelectorAll<SVGGElement>(partSelector(PART.pattern))];
  const anchor = f?.topBeforeLink != null ? pats[f.topBeforeLink] : null;
  tops.forEach((p) => (anchor ? anchor.before(p) : group?.appendChild(p)));
  pats.forEach((g, k) => {
    const base = linkX(k);
    const pose = f?.links[k];
    g.setAttribute(
      "transform",
      pose
        ? `translate(${(base + pose.dx).toFixed(2)} ${pose.dy.toFixed(2)}) rotate(${pose.angle.toFixed(1)} ${FRAME.linkW / 2} ${BODY_CY})`
        : `translate(${base} 0)`,
    );
  });
}

/**
 * 마이페이지의 놀이 무대. 지금까지의 허리를 줄여 그리고 제자리에서 걷는다.
 * 동작이 오면 걷기를 멈추고 다리가 자리 잡은 뒤 동작을 하고, 끝나면 onMoveEnd를 부른다.
 * 동작 줄이기에서는 걷지 않고, 동작은 멈춘 한 장면만 보인다.
 */
export function PetPlay({ links, character, moodColor, move, onMoveEnd }: PetPlayProps) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const fit = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"walk" | "settle" | "move">("walk");
  const endRef = useRef(onMoveEnd);
  const phaseRef = useRef(phase);
  useEffect(() => {
    endRef.current = onMoveEnd;
    phaseRef.current = phase;
  });
  const n = links.length;
  const ms = reduced ? REDUCED_MOVE_MS : move ? MOVE_MS[move] : 0;

  // 무대 폭에 맞춰 줄이되(너무 작아지지 않게), 발바닥을 골목 땅 선 위에 세운다. 무대 크기가 바뀌면 다시 맞춘다.
  // 줄인 배율로 허리 우표 띠 윗선이 정해지고, 골목의 집 지붕 높이가 그 선을 따른다(배율 state가 바뀌면 골목만 한 번 더 그린다)
  const [overflow, setOverflow] = useState(false);
  const [scale, setScale] = useState<number>(PLAY_SCALE.max);
  useLayoutEffect(() => {
    const el = fit.current;
    const stage = box.current;
    const svg = el?.querySelector("svg");
    if (!el || !stage || !svg) return;
    const fitToStage = () => {
      const fitted = playScale(stage.clientWidth, Number(svg.getAttribute("width")));
      const next = fitted.scale;
      setOverflow(fitted.overflow);
      setScale(next);
      // 변형 전 배치(offset)로 계산한다. 변형을 바꾼 직후 잰 화면 위치는 이전 변형을 담을 수 있어서다.
      // 그림은 상자 위끝에 붙고 상자 가운데를 축으로 줄므로, 줄인 뒤 발바닥 y는 cy + scale * (feetY - cy)다
      const cy = el.offsetHeight / 2;
      const feet = el.offsetTop + cy + next * (FRAME.feetY - cy);
      const sole = stage.clientHeight - STAGE_FEET_INSET;
      el.style.transform = `translateY(${(sole - feet).toFixed(1)}px) scale(${next.toFixed(3)})`;
    };
    fitToStage();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fitToStage);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [n]);

  useEffect(() => {
    const svg = fit.current?.querySelector("svg");
    if (!svg) return;
    if (!move) {
      setPhase("walk");
      paintFrame(svg, null);
      return;
    }
    let raf = 0;
    const settle = phaseRef.current === "walk" && !reduced ? SETTLE_MS : 0;
    setPhase("settle");
    const begin = setTimeout(() => {
      setPhase("move");
      if (reduced) {
        paintFrame(svg, stillFrame(move, n));
        return;
      }
      const t0 = performance.now();
      raf = requestAnimationFrame(function frame(now) {
        const t = now - t0;
        if (t > ms) return paintFrame(svg, null);
        paintFrame(svg, bendFrame(move, n, t, ms, moveEnvelope(move, t, ms)));
        raf = requestAnimationFrame(frame);
      });
    }, settle);
    const end = setTimeout(() => {
      paintFrame(svg, null);
      endRef.current?.();
    }, settle + ms);
    return () => {
      clearTimeout(begin);
      clearTimeout(end);
      cancelAnimationFrame(raf);
      paintFrame(svg, null);
    };
  }, [move, n, ms, reduced]);

  const walking = !move && !reduced;
  // 세 동작 모두 허리가 굽는 관 하나가 된다. 마디 몸통을 남기면 무늬만 곡선을 따라 떨어져 나간다
  const bending = phase === "move" && move !== null;
  const cls = [styles.stage, walking && styles.walk, phase === "move" && move && styles[move], bending && styles.bend].filter(Boolean).join(" ");
  const vars = {
    "--step-ms": `${WALK.stepMs}ms`,
    "--leg-deg": `${WALK.legDeg}deg`,
    "--bob-ms": `${WALK.bobMs}ms`,
    "--bob-px": `${WALK.bobPx}px`,
    "--floor-shift": `${WALK.floorShift}px`,
    "--floor-ms-near": `${WALK.floorMs[0]}ms`,
    "--floor-ms-far": `${WALK.floorMs[1]}ms`,
    "--move-ms": `${ms}ms`,
    "--play-stage-height": `${PLAY_STAGE_HEIGHT}px`,
    "--alley-ground": `${ALLEY_GROUND_INSET}px`,
  } as CSSProperties;

  return (
    <div ref={box} className={cls} style={vars} data-overflow={overflow || undefined}>
      {/* 뒤에 오늘 화면과 같은 골목. 우체통은 오늘 화면에만 있다 */}
      <div className={styles.playAlley} aria-hidden="true">
        <SkyAlley height={PLAY_STAGE_HEIGHT} bandTop={bandTopInset(STAGE_FEET_INSET, scale)} />
      </div>
      <div ref={fit} className={styles.fit}>
        <div className={styles.bob}>
          <Pet links={links} character={character} moodColor={moodColor} bendLayer />
        </div>
      </div>
    </div>
  );
}
