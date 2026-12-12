"use client";

import type { FriendId, Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Alley } from "@/entities/pet/Alley";
import { POSTBOX_EAR } from "@/entities/pet/alleyArt";
import type { Expression } from "@/entities/pet/expression";
import { Pet } from "@/entities/pet/Pet";
import { skyAt } from "@/entities/pet/sky";
import styles from "./Yard.module.css";

/** 골목 그림 높이. 그 아래는 앞마당이다 */
const ALLEY_HEIGHT = 232;
/** 표정과 친구 한마디가 머무는 시간 */
const SHOW_MS = 2400;
const MOOD_FACE = { 1: "hard", 2: "meh", 3: "okay", 4: "good", 5: "great" } as const satisfies Record<Mood, Expression>;

/** 후미 표정. 자는 동안은 늘 자는 얼굴이고(누르면 뒤척이기만 한다), 누른 뒤 잠깐은 그날 기분 표정, 서운한 동안은 시무룩, 그 밖에는 좋은 얼굴이다 */
function faceOf({ asleep, tapped, todayMood, sulky }: { asleep: boolean; tapped: boolean; todayMood: Mood | null; sulky: boolean }): Expression {
  if (asleep) return "sleep";
  if (tapped) return todayMood ? MOOD_FACE[todayMood] : "okay";
  if (sulky) return "meh";
  return "good";
}
/** 앞마당 낙엽(Figma 252:4148): 무대 안 가운데 자리(x는 무대 폭 343 기준), 기울기, 빛. 비운 날 하루에 다섯 잎씩, 사흘이면 다 쌓인다 */
const LEAF_SPOTS = [
  [30, 330, 0, 1],
  [70, 318, -47, 2],
  [110, 333, -94, 3],
  [160, 326, -141, 1],
  [205, 336, -8, 2],
  [250, 320, -55, 3],
  [300, 332, -102, 1],
  [90, 296, -149, 2],
  [190, 300, -16, 3],
  [285, 300, -63, 1],
  [140, 312, -110, 2],
  [230, 310, -157, 3],
  [40, 300, -24, 1],
  [320, 316, -71, 2],
] as const;
const LEAVES_PER_DAY = 5;
/** 앞마당 풀 포기 자리(무대 안 왼쪽 위) */
const TUFTS = [
  [28, 239],
  [120, 231],
  [300, 245],
  [190, 295],
  [70, 299],
] as const;
/** 무대 폭. 그림 자리는 이 폭에 대한 비율로 놓아 넓은 화면에서도 같은 자리에 온다 */
const STAGE_W = 343;
const pct = (x: number) => `${((x / STAGE_W) * 100).toFixed(2)}%`;

/**
 * 후미네 마당 무대. 오늘 화면과 같은 골목(시각에 따른 하늘, 우체통)에 후미네 집 문패, 앞마당의 짧은 후미와 말풍선,
 * 와 있는 친구, 쌓인 낙엽을 그린다. 후미를 누르면 그날 기분 표정을 잠깐 짓고(자는 동안은 뒤척인다), 친구를 누르면 친구가 손글씨로 한마디 한다
 */
export function YardStage({
  now,
  speech,
  asleep,
  sulky,
  leaves,
  visitor,
  todayMood,
  friendLine,
}: {
  now: Date;
  speech: string;
  asleep: boolean;
  sulky: boolean;
  leaves: number;
  visitor: FriendId | null;
  todayMood: Mood | null;
  friendLine: (friend: FriendId) => string;
}) {
  const t = useTranslations("yard");
  const tName = useTranslations("character");
  const [tapped, setTapped] = useState(false);
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (!tapped && !talking) return;
    const timer = setTimeout(() => {
      setTapped(false);
      setTalking(false);
    }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [tapped, talking]);

  const face = faceOf({ asleep, tapped, todayMood, sulky });
  return (
    <section className={styles.stage} aria-label={t("stage.label")}>
      <div className={styles.alley}>
        <Alley sky={skyAt(now)} height={ALLEY_HEIGHT} homeDark={asleep} />
      </div>
      <svg className={styles.yardArt} aria-hidden="true">
        <line x1="0" x2="100%" y1="322" y2="322" stroke="var(--color-brown)" strokeWidth="2.1" />
        {TUFTS.map(([x, y]) => (
          <svg key={`${x}`} x={pct(x)} y={y} overflow="visible">
            <path d="M0 5C1.3-.3 2.7-.3 4 5 5.3-1.7 6.7-1.7 8 5 9.3.3 10.7.3 12 5" fill="none" stroke="var(--color-brown)" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        ))}
        {LEAF_SPOTS.slice(0, leaves * LEAVES_PER_DAY).map(([x, y, turn, tone]) => (
          <svg key={`${x}-${y}`} x={pct(x)} y={y} overflow="visible" data-part="leaf">
            <g transform={`rotate(${turn})`}>
              <path d="M-7 0C-4-5 4-5 7 0 4 5-4 5-7 0Z" fill={`var(--color-leaf-${tone})`} stroke="var(--color-brown)" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M-6 0H6" stroke="var(--color-brown)" strokeWidth="1" />
            </g>
          </svg>
        ))}
        <HomeMark label={t("stage.home")} />
      </svg>
      {speech && (
        <p className={styles.bubble} aria-live="polite">
          {speech}
        </p>
      )}
      {visitor && (
        <button type="button" className={styles.friend} onClick={() => setTalking(true)} aria-label={tName(visitor)} data-press>
          <Pet links={[]} character={visitor} moodColor="var(--color-mood-4)" />
          {talking && <span className={styles.friendLine}>{friendLine(visitor)}</span>}
        </button>
      )}
      <button
        type="button"
        className={styles.fumi}
        onClick={() => setTapped(true)}
        aria-label={t("stage.fumi")}
        data-press
        data-face={face}
        data-stir={asleep && tapped ? "" : undefined}
      >
        <Pet links={[]} moodColor="var(--color-mood-4)" expression={face} />
      </button>
    </section>
  );
}

/** 맨 왼쪽 집(후미네) 지붕의 고양이 귀와 문패(Figma 252:4133). 골목 그림과 같은 선, 귀 안은 우체통 귀와 같은 분홍 */
function HomeMark({ label }: { label: string }) {
  return (
    <g transform="translate(7 103)">
      <path d="M5 19L6.6 7.4C6.9 6 7.6 5.6 8.8 6.4L15 11.5M35 19L33.4 7.4C33.1 6 32.4 5.6 31.2 6.4L25 11.5" fill="var(--color-stage)" stroke="var(--color-brown)" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M7.6 15.6L8.4 10 12.2 12.8ZM32.4 15.6L31.6 10 27.8 12.8Z" fill={POSTBOX_EAR} stroke="var(--color-brown)" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="6.5" y="48" width="27" height="11" rx="1.5" fill="var(--color-stage)" stroke="var(--color-brown)" strokeWidth="1.4" />
      <text x="20" y="56" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--color-brown)">
        {label}
      </text>
    </g>
  );
}
