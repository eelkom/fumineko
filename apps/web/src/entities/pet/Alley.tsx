"use client";

import { ColorStage } from "@fumineko/tokens";
import { memo, useId, useSyncExternalStore, type CSSProperties } from "react";
import { DaySky, Houses, INK, LINE, NightSky, POSTBOX, PostBox, sceneOf } from "./alleyArt";
import { skyAt, type Sky } from "./sky";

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
 * 땅 선은 아래에서 ALLEY_GROUND_INSET이고 집 세 채와 우체통이 그 위에 선다.
 * 하늘(해, 달, 별, 구름)은 감싼 요소의 CSS 변수 --clear-x, --clear-y, --clear-w, --clear-h 사각형을 비운다(오늘 화면의 말풍선 둘레). 변수가 없으면 비우지 않는다.
 * paper를 켜면 흰 종이를 깐다(이미지로 옮겨 그리는 엽서). 화면에서는 무대 상자가 흰 종이다
 */
export const Alley = memo(function Alley({
  sky,
  height = H,
  postbox = true,
  paper = false,
}: {
  sky: Sky;
  height?: number;
  postbox?: boolean;
  paper?: boolean;
}) {
  const scene = sceneOf(sky);
  const ground = height - ALLEY_GROUND_INSET;
  // 한 화면에 골목이 둘 있어도 마스크 id가 겹치지 않게 한다
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `alley-clear${uid}`;
  // 후미 손 선처럼 아주 약하게 흔들리는 선
  const wobbleId = `alley-wobble${uid}`;
  return (
    <svg data-sky={sky} data-scene={scene} width="100%" height={height} aria-hidden="true">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse">
          <rect width="100%" height="100%" fill="#fff" />
          <rect data-part="clearing" style={CLEARING} fill="#000" />
        </mask>
        <filter id={wobbleId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" />
        </filter>
      </defs>
      {paper && <rect width="100%" height="100%" fill={ColorStage} />}
      <g filter={`url(#${wobbleId})`}>
        <g mask={`url(#${maskId})`}>{scene === "night" ? <NightSky /> : <DaySky />}</g>
        <Houses ground={ground} scene={scene} />
        <line data-part="ground" x1="0" x2="100%" y1={ground} y2={ground} stroke={INK} strokeOpacity="0.6" strokeWidth={LINE} />
        {postbox && (
          <svg x="100%" y={ground - POSTBOX.height} overflow="visible">
            <g transform={`translate(${-POSTBOX.right} 0)`}>
              <PostBox />
            </g>
          </svg>
        )}
      </g>
    </svg>
  );
});

/** 하늘에서 비우는 사각형. 감싼 요소가 준 CSS 변수를 따르고, 없으면 크기 0이다 */
const CLEARING = { x: "var(--clear-x, 0px)", y: "var(--clear-y, 0px)", width: "var(--clear-w, 0px)", height: "var(--clear-h, 0px)" } as CSSProperties;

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
