"use client";

import { ColorStage } from "@fumineko/tokens";
import { memo, useId, useSyncExternalStore } from "react";
import { DaySky, Houses, INK, LINE, NightSky, POSTBOX, PostBox, SKY_GLOW, sceneOf } from "./alleyArt";
import { skyAt, type Sky } from "./sky";

/**
 * 후미네 마당 무대와 꾸미기 미리보기의 골목(Figma 마당 무대 252:4089, 꾸미기 미리보기 252:9167). 둘은 같은 골목을 그린다.
 * 높이 232에 땅 선은 아래에서 26(무대 위에서 206)이라, 지붕의 귀와 문패(HomeMark)가 집에 맞는다
 */
export const YARD_ALLEY = { height: 232, groundInset: 26 } as const;
/** 골목 기본 높이. 돌아보기 담장 뒤 하늘처럼 높이를 주지 않은 곳이 쓴다 */
const H = 172;
/** 땅 선(가운데)이 무대 아래에서 떨어진 거리. 후미 발바닥이 이 선 바로 위에 선다 */
export const ALLEY_GROUND_INSET = 21;
/** 후미 발바닥이 무대 아래에서 떨어진 거리. 땅 선 바로 위에 선다(오늘 무대와 놀기 무대. Today.module.css의 22와 같다) */
export const STAGE_FEET_INSET = ALLEY_GROUND_INSET + 1;

/**
 * 후미가 사는 골목(D6). 칠하지 않은 바탕에 갈색 선으로 왼쪽의 집 세 채, 낮에는 해와 구름과 굴뚝 연기,
 * 밤에는 초승달과 별과 불 켜진 창, 무대 폭을 가로지르는 땅 선, 머리 쪽 끝의 고양이 귀 우체통을 그린다.
 * 그림은 늘리지 않고 px로 그린다: 집은 왼쪽, 우체통은 오른쪽 끝에 붙고 구름과 별은 무대 폭에 대한 비율 자리에 놓인다.
 * 땅 선은 아래에서 groundInset(주지 않으면 ALLEY_GROUND_INSET)이고 집 세 채와 우체통이 그 위에 선다.
 * paper를 켜면 흰 종이를 깐다(이미지로 옮겨 그리는 엽서). 화면에서는 무대 상자가 흰 종이다
 */
export const Alley = memo(function Alley({
  sky,
  height = H,
  groundInset = ALLEY_GROUND_INSET,
  postbox = true,
  paper = false,
  homeDark = false,
  glow = false,
}: {
  sky: Sky;
  height?: number;
  /** 땅 선(가운데)이 무대 아래에서 떨어진 거리 */
  groundInset?: number;
  postbox?: boolean;
  paper?: boolean;
  /** 후미네 집 창만 끈다(후미네 마당에서 불을 끈 밤) */
  homeDark?: boolean;
  /** 단골 하늘 효과. 아침 해돋이, 저녁 노을, 밤 연보라 하늘을 땅 선 위에 칠하고 해 자리를 바꾼다(낮 햇살은 후미네 마당이 그린다) */
  glow?: boolean;
}) {
  const scene = sceneOf(sky);
  const ground = height - groundInset;
  // 한 화면에 골목이 둘 있어도 흔들림 필터 id가 겹치지 않게 한다
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  // 후미 손 선처럼 아주 약하게 흔들리는 선
  const wobbleId = `alley-wobble${uid}`;
  const glowStops = glow ? SKY_GLOW[sky] : undefined;
  const glowId = `alley-glow${uid}`;
  return (
    <svg data-sky={sky} data-scene={scene} width="100%" height={height} aria-hidden="true">
      <defs>
        <filter id={wobbleId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" />
        </filter>
      </defs>
      {paper && <rect width="100%" height="100%" fill={ColorStage} />}
      {glowStops && (
        <g data-part="sky-glow" data-sky={sky}>
          <linearGradient id={glowId} x1="0" y1="0" x2="0" y2="1">
            {glowStops.map(([offset, color, opacity]) => (
              <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
            ))}
          </linearGradient>
          <rect width="100%" height={ground} fill={`url(#${glowId})`} />
        </g>
      )}
      <g filter={`url(#${wobbleId})`}>
        {scene === "night" ? <NightSky /> : <DaySky sky={sky} glow={glow} ground={ground} />}
        <Houses ground={ground} scene={scene} homeDark={homeDark} />
        <line data-part="ground" x1="0" x2="100%" y1={ground} y2={ground} stroke={INK} strokeOpacity="0.6" strokeWidth={LINE} />
        {postbox && (
          <svg data-part="postbox-spot" x="100%" y={ground - POSTBOX.height} overflow="visible">
            <g transform={`translate(${-POSTBOX.right} 0)`}>
              <PostBox />
            </g>
          </svg>
        )}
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

/** 지금 시각의 하늘로 그린 골목. 오늘 화면 말고는 우체통 없이 쓴다(돌아보기 월간, 후미 탭 놀기 무대) */
export function SkyAlley({ height = H, postbox = false }: { height?: number; postbox?: boolean }) {
  const sky = useSky();
  return <Alley sky={sky} height={height} postbox={postbox} />;
}
