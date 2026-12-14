"use client";

// 컷에 후미와 함께 놓는 친구와 소품 그림. 자리와 크기는 Figma 컷(252:20344)의 값이다.
// 친구 그림이 커서 스무 컷 가운데 몇 컷만 쓰는 이 그림들은 이모티콘 화면이 따로 불러온다

import { PostBox } from "@/entities/pet/alleyArt";
import { HEART_PATH } from "@/entities/pet/heartArt";
import { SobaNap } from "@/entities/pet/SobaNap";
import { PoteByPost, YuzuOnFence } from "@/entities/pet/YardFriendArt";
import { SvgStamp } from "@/entities/stamp/Stamp";
import type { CutProp } from "./cuts";

/** 편지 왔어 컷의 소식 봉투(Figma 252:20465): 우체통 투입구째 비스듬히 기운 흰 봉투 */
function Envelope() {
  return (
    <svg x="205.3" y="135.9" width="97" height="64" viewBox="0 0 97 64" fill="none" stroke="var(--color-brown)" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M23.94 4.03L77.31 17.34C79.69 17.97 81.17 20.4 80.58 22.79L73.31 51.92C72.72 54.31 70.29 55.78 67.85 55.19L14.48 41.88C12.09 41.29 10.61 38.86 11.21 36.42L18.48 7.35C19.07 4.91 21.5 3.43 23.94 4.03Z"
        fill="white"
        strokeWidth="6"
      />
      <path d="M18.45 2.5L46.96 32.81L86.36 19.42" strokeWidth="5" />
      <path
        d="M82.89 45.13L11.1 35.04C6.31 34.37 1.89 37.7 1.22 42.49 0.55 47.28 3.88 51.7 8.66 52.37L80.46 62.46C85.24 63.14 89.67 59.8 90.34 55.02 91.01 50.23 87.68 45.81 82.89 45.13Z"
        fill="var(--color-brown)"
        stroke="none"
      />
    </svg>
  );
}

/** 하트는 두 컷 모두 왼쪽 끝 266.4에 놓이고 높이만 다르다 */
const HEART_X = 266.4;

/** 하트 한 칸(Figma 252:20470). 15x13 하트를 44 칸 안에 키운다 */
function Heart({ y }: { y: number }) {
  return <path transform={`translate(${HEART_X + 3.67} ${y + 6.11}) scale(2.444)`} d={HEART_PATH} fill="var(--color-brown)" stroke="var(--color-brown)" strokeWidth="1.6" strokeLinejoin="round" />;
}

/** 후미 옆에 놓는 친구와 소품. 자리와 크기는 Figma 컷의 값이다 */
export default function CutPropArt({ prop }: { prop: CutProp }) {
  switch (prop) {
    case "envelope":
      return <Envelope />;
    case "heart":
      return <Heart y={115.1} />;
    case "heartLow":
      return <Heart y={136.7} />;
    case "pote":
      return (
        <svg x="66.8" y="238.3" width="153.8" height="76.9" viewBox="0 0 92 46">
          <PoteByPost />
        </svg>
      );
    case "soba":
      return (
        <svg x="88.7" y="213.9" width="134.4" height="48" viewBox="0 0 75 27">
          <SobaNap />
        </svg>
      );
    case "yuzu":
      return (
        <svg x="38.2" y="245.7" width="155.6" height="67.4" viewBox="0 0 88 39">
          <YuzuOnFence />
        </svg>
      );
    case "postbox":
      return (
        <g transform="translate(20 180.6) scale(2.089)">
          <PostBox />
        </g>
      );
    case "stamp":
      return (
        <g transform="rotate(8 249.9 129)">
          <SvgStamp kind={5} size="L" x={211.9} y={91} width={76} height={76} />
        </g>
      );
  }
}
