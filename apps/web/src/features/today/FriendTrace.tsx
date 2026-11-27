"use client";

import type { FriendId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { EAR_IN, INK } from "@/features/pet/art/common";
import { YUZU_COAT } from "@/features/pet/art/yuzu";
import styles from "./Today.module.css";

// 친구 흔적의 자리. 길이 캡션(왼쪽 16)과 겹치지 않게 무대 가운데 쪽에 둔다
const PAW_PRINTS = [
  { x: 150, y: 163, turn: 72 },
  { x: 180, y: 152, turn: 66 },
  { x: 212, y: 162, turn: 74 },
] as const;
const EAR = "M-7 147 C-8 138 -7 130 -3 124.5 Q-1.6 123 0 124 C3 128 6 134 8 147 Z";
const EAR_INNER = "M-4 147 C-4.6 140 -4 134 -1.8 129.5 C0.6 133 2.6 138 3.8 147 Z";

// 무대 그림 좌표: 오늘 무대(Today.module.css .stage)와 같은 375×172, 땅은 142부터
const STAGE = { width: 375, height: 172, ground: 142 } as const;

function SobaPawPrints() {
  return PAW_PRINTS.map(({ x, y, turn }) => (
    <g key={x} transform={`translate(${x} ${y}) rotate(${turn}) scale(1.25)`} fill={INK} fillOpacity={0.42}>
      <ellipse cx="0" cy="2.2" rx="3.4" ry="2.8" />
      <circle cx="-3.6" cy="-2.4" r="1.25" />
      <circle cx="-1.2" cy="-3.9" r="1.25" />
      <circle cx="1.6" cy="-3.9" r="1.25" />
      <circle cx="3.9" cy="-2.3" r="1.25" />
    </g>
  ));
}

const EAR_TIPS = [
  { x: 146, flip: -1 },
  { x: 170, flip: 1 },
] as const;

function YuzuEarTips() {
  return (
    <>
      {EAR_TIPS.map(({ x, flip }) => (
        <g key={x} transform={`translate(${x} 0) scale(${flip} 1)`}>
          <path d={EAR} fill={YUZU_COAT.base} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d={EAR_INNER} fill={EAR_IN} />
        </g>
      ))}
      {/* 귀 밑동을 바닥 띠 색으로 가려 띠 뒤에서 솟은 것처럼 보인다 */}
      <rect x="130" y={STAGE.ground} width="56" height="9" className={styles.groundBand} />
    </>
  );
}

/** 무대에 흔적을 남기는 친구. 포테는 무대가 아니라 펼친 쪽지 서명 옆 소인으로 남는다 */
export type StageFriend = Exclude<FriendId, "pote">;
export const isStageFriend = (friend: FriendId | null): friend is StageFriend => friend === "soba" || friend === "yuzu";

/** 무대 위에 겹쳐 그리는 오늘의 친구 흔적. 소바는 바닥 띠 위 발자국 셋, 유즈는 바닥 띠 뒤로 솟은 귀 끝 둘이다 */
export function FriendTrace({ friend }: { friend: StageFriend }) {
  const t = useTranslations();
  const label = t(`friendTrace.${friend}`, { name: t(`character.${friend}`) });
  return (
    <svg
      className={styles.friendTrace}
      viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
      width={STAGE.width}
      height={STAGE.height}
      role="img"
      aria-label={label}
      data-friend={friend}
    >
      {friend === "soba" ? <SobaPawPrints /> : <YuzuEarTips />}
    </svg>
  );
}

/** 포테가 펼친 쪽지 서명 옆에 찍은 소인. 안에 오늘 날짜(월.일)가 있다 */
export function PotePostmark({ day, label }: { day: string; label: string }) {
  return (
    <svg className={styles.postmark} width="32" height="32" viewBox="0 0 32 32" role="img" aria-label={label}>
      <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
      <text x="16" y="19.5" textAnchor="middle" fill="currentColor">
        {day}
      </text>
    </svg>
  );
}
