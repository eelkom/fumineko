import type { CharacterId } from "@fumineko/domain";
import type { ReactNode } from "react";
import { BellShape, CHARACTER_ART } from "@/entities/pet/art/index";
import { HandLine } from "@/entities/pet/HandLine";
import styles from "./WallLegs.module.css";

/** 후미 꼬리: 오늘 화면처럼 줄무늬 없이 짧게 말려 올라간다 */
const FUMI_TAIL = "M226 311.7 C232 327 247 334 257 329 C264 325.5 262 317 256 319";
const YUZU_TAIL = "M226 311.7 C236 331 254 339 268 336 C279 334.5 283 329.5 281 324";
const OUTLINE = { stroke: "var(--color-brown)", strokeWidth: 2, strokeLinejoin: "round" } as const;

/**
 * 아래 담장 선 밑으로 보이는 꼬리. 다리 SVG 좌표이고 다리보다 먼저 그린다.
 * 선 아래끝(y 311.7) 위는 그리지 않는다(viewBox가 거기서 시작한다). 캐릭터마다 오늘 화면의 꼬리를 담장 굵기로 옮겼다.
 */
const WALL_TAILS: Record<CharacterId, ReactNode> = {
  fumi: (
    <>
      <path d={FUMI_TAIL} fill="none" stroke="var(--color-brown)" strokeWidth="10" strokeLinecap="round" />
      <path d={FUMI_TAIL} fill="none" stroke="var(--coat)" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  // 가늘고 끝이 뾰족한 낫 모양
  soba: (
    <path
      d="M236 312 C239 327 252 334.5 267 332.5 C274 331.5 280 327.5 284.5 321.5 C278.5 325 273 326.8 267 327 C256 327.3 248 321.5 246 312 Z"
      fill="var(--coat)"
      {...OUTLINE}
    />
  ),
  // 다리 바깥으로 비스듬히 나온 짧은 몽당 꼬리와 털 뭉치 표시
  pote: (
    <>
      <path d="M234.5 312 C236.5 320 241 325.5 247 326 C252.5 326.5 255 322 253 317.5 C251 313.5 247 311 243.5 309.5 Z" fill="var(--coat)" {...OUTLINE} />
      <path d="M246.5 322.6 C248.5 323.4 250.5 322.8 251.2 321" fill="none" stroke="var(--color-brown)" strokeWidth="1.1" strokeLinecap="round" />
    </>
  ),
  // 가는 꼬리 끝에 리본 방울
  yuzu: (
    <>
      <path d={YUZU_TAIL} fill="none" stroke="var(--color-brown)" strokeWidth="7.4" strokeLinecap="round" />
      <path d={YUZU_TAIL} fill="none" stroke="var(--coat)" strokeWidth="3.4" strokeLinecap="round" />
      <g transform="translate(281 324) scale(1.1)">
        <BellShape />
      </g>
    </>
  ),
};

const LEG = (x: number) => `M${x} 309.7 V330.7 C${x} 337.2 ${x + 13} 337.2 ${x + 13} 330.7 V309.7 Z`;

/** 다리 그림 범위: 아래 담장 선 아래끝(y 311.7)부터 꼬리 끝(x 297, y 345)까지. 크기는 WallLegs.module.css가 정한다 */
const LEGS_VIEWBOX = "171.5 311.7 128 36";

/** 화면 담장 달력의 꼬리 그림 크기(WallLegs.module.css .legs). 공유 카드는 이 크기로 그려 옮긴다 */
export const LEGS_SIZE = { width: 89.6, height: 25.2 } as const;

/** 아래 담장 선 밑: 캐릭터의 꼬리와 뒷다리 둘. 앞발 굵기에 맞춰 시안의 0.7배로 그린다 */
export function Legs({ character, className = styles.legs, size }: { character: CharacterId; className?: string | undefined; size?: { width: number; height: number } }) {
  return (
    <svg className={className} viewBox={LEGS_VIEWBOX} {...size} aria-hidden="true">
      <HandLine region="wide">
        {WALL_TAILS[character]}
        {/* 누운 몸은 다리 없이 꼬리만 내린다 */}
        {!CHARACTER_ART[character].lying &&
          [201.5, 221.5].map((x) => (
            <g key={x} data-leg>
              <path d={LEG(x)} fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
              <path d={`M${x + 4.5} 335.3 v-3 M${x + 8.5} 335.3 v-3`} fill="none" stroke="var(--color-brown)" strokeWidth="1.1" strokeLinecap="round" />
            </g>
          ))}
      </HandLine>
      <ellipse cx="222" cy="338.7" rx="30" ry="2.2" fill="#000" fillOpacity=".06" />
    </svg>
  );
}
