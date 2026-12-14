"use client";

import type { FriendId, FumiPose, Mood, Wear } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import { Alley } from "@/entities/pet/Alley";
import { POSTBOX_EAR, SUN_BEAM } from "@/entities/pet/alleyArt";
import { PetWear } from "@/entities/pet/decorArt";
import type { Expression } from "@/entities/pet/expression";
import { Pet } from "@/entities/pet/Pet";
import { skyAt } from "@/entities/pet/sky";
import { useRub } from "./useRub";
import styles from "./Yard.module.css";

/** 친구 그림은 친구가 온 날에만 받는다 */
const YardFriendArt = dynamic(() => import("./YardFriendArt"), { ssr: false });

/** 골목 그림 높이. 그 아래는 앞마당이다 */
const ALLEY_HEIGHT = 232;
/** 표정과 친구 한마디가 머무는 시간 */
const SHOW_MS = 2400;
const MOOD_FACE = { 1: "hard", 2: "meh", 3: "okay", 4: "good", 5: "great" } as const satisfies Record<Mood, Expression>;

/**
 * 자세마다의 얼굴(Figma 252:3041). 무료 마당은 기분 얼굴 다섯, 기다리는 얼굴(기본), 자는 얼굴만 쓴다.
 * 꾸벅과 졸린 눈은 자는 얼굴을 쓰되 잠든 것이 아니라서 z를 CSS로 숨긴다(Yard.module.css)
 */
const POSE_FACE = {
  sleep: "sleep",
  sulky: "meh",
  greet: "good",
  stretch: "good",
  doze: "sleep",
  sunset: "base",
  drowsy: "sleep",
  roll: "great",
  nap: "sleep",
  rest: "good",
} as const satisfies Record<FumiPose, Expression>;

/** 후미 표정. 자는 동안은 늘 자는 얼굴이고(누르면 뒤척이기만 한다), 누른 뒤 잠깐은 그날 기분 표정, 문지르는 동안은 좋은 얼굴, 그 밖에는 자세의 얼굴이다 */
function faceOf({ pose, tapped, purring, todayMood }: { pose: FumiPose; tapped: boolean; purring: boolean; todayMood: Mood | null }): Expression {
  if (pose === "sleep") return "sleep";
  if (purring) return "good";
  if (tapped) return todayMood ? MOOD_FACE[todayMood] : "okay";
  return POSE_FACE[pose];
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
 * 와 있는 친구(소바는 후미 등 위, 포테는 우체통 옆, 유즈는 담장 위. 셋이 모이는 날 유즈는 포테 왼편으로 비킨다), 쌓인 낙엽을 그린다. 후미는 시간대와 그날 봉투로 정한 자세로 있다. 후미를 누르면 그날 기분 표정을 잠깐 짓고(자는 동안은 뒤척인다),
 * 문지르면 골골하며 쓰다듬은 것으로 센다(자는 동안은 뒤척이기만 한다). 친구를 누르면 친구가 손글씨로 한마디 한다
 */
export function YardStage({
  now,
  speech,
  pose,
  headTurn,
  leaves,
  visitors,
  regular = false,
  wear = {},
  todayMood,
  friendLine,
  onRub,
}: {
  now: Date;
  speech: string;
  pose: FumiPose;
  /** 고개 움직이기가 열렸는가. 열리면 문지르는 동안 손가락 쪽으로 고개를 돌린다 */
  headTurn: boolean;
  leaves: number;
  visitors: readonly FriendId[];
  /** 단골이면 시간대 하늘 효과(아침 해돋이, 낮 햇살, 저녁 노을, 밤 연보라)를 더한다 */
  regular?: boolean;
  /** 지금 보이는 옷(단골이 입힌 것). 짧은 후미에 겹친다 */
  wear?: Wear;
  todayMood: Mood | null;
  friendLine: (friend: FriendId) => string;
  onRub: () => void;
}) {
  const t = useTranslations("yard");
  const tName = useTranslations("character");
  const [tapped, setTapped] = useState(false);
  const [talking, setTalking] = useState<FriendId | null>(null);
  useEffect(() => {
    if (!tapped && !talking) return;
    const timer = setTimeout(() => {
      setTapped(false);
      setTalking(null);
    }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [tapped, talking]);

  const asleep = pose === "sleep";
  // 자는 후미는 문질러도 깨지 않고 뒤척이기만 한다
  const rub = useRub(asleep ? () => setTapped(true) : onRub);
  const purring = rub.purring && !asleep;
  /** 문지르는 손가락 쪽으로 고개를 돌리는 중(고개 움직이기가 열렸을 때만) */
  const turning = purring && headTurn;
  const face = faceOf({ pose, tapped, purring, todayMood });
  const sky = skyAt(now);
  // 소바는 후미 등 위에 엎드리므로 자세마다 자리를 옮기는 후미 자리 안에 두고, 포테와 유즈는 무대에 바로 둔다
  const gathered = visitors.length > 1;
  const spot = (friend: FriendId) => (
    <FriendSpot key={friend} friend={friend} gathered={gathered} name={tName(friend)} line={talking === friend ? friendLine(friend) : null} onTalk={setTalking} />
  );
  return (
    <section className={styles.stage} aria-label={t("stage.label")}>
      <div className={styles.alley}>
        <Alley sky={sky} height={ALLEY_HEIGHT} homeDark={asleep} glow={regular} />
      </div>
      <svg className={styles.yardArt} aria-hidden="true">
        {regular && sky === "day" && <SunBeams />}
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
      {visitors.filter((f) => f !== "soba").map(spot)}
      <div className={styles.fumiSpot} data-pose={pose}>
        <button
          type="button"
          className={styles.fumi}
          onClick={() => {
            if (!rub.consumeRubbed()) setTapped(true);
          }}
          {...rub.handlers}
          aria-label={t("stage.fumi")}
          data-press
          data-face={face}
          data-pose={pose}
          data-purr={purring ? "" : undefined}
          data-turn={turning ? "" : undefined}
          data-stir={asleep && tapped ? "" : undefined}
        >
          <PoseMarks pose={pose} />
          <Pet links={[]} moodColor="var(--color-mood-4)" expression={face} />
          <PetWear className={styles.wear} head={wear.head} neck={wear.neck} />
        </button>
        {visitors.includes("soba") && spot("soba")}
        {pose === "doze" && !tapped && !purring && <span className={styles.poseWord} aria-hidden="true">{t("stage.doze")}</span>}
        {purring && <span className={styles.poseWord} aria-hidden="true">{t("stage.purr")}</span>}
      </div>
    </section>
  );
}

/** 와 있는 친구 하나. 누르면 손글씨로 한마디 한다. 자리는 data-friend로 CSS가 정한다 */
function FriendSpot({ friend, gathered, name, line, onTalk }: { friend: FriendId; gathered: boolean; name: string; line: string | null; onTalk: (friend: FriendId) => void }) {
  return (
    <button type="button" className={styles.friend} onClick={() => onTalk(friend)} aria-label={name} data-press data-friend={friend} data-gathered={gathered ? "" : undefined}>
      <YardFriendArt friend={friend} />
      {line && <span className={styles.friendLine}>{line}</span>}
    </button>
  );
}

/**
 * 단골 낮 햇살(Figma 252:7059, 252:7060을 무대 폭 343으로 키운 값). 왼쪽 위 해 가운데(28, 30)에서 아래로 퍼지는 빛줄기 셋과
 * 후미 밑에 고인 볕이다. 해가 무대 왼쪽에서 px로 붙으므로 빛줄기는 px로 그린다
 */
function SunBeams() {
  const id = `sun-beam${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <g data-part="sun-beams">
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={SUN_BEAM.light} stopOpacity="0" />
        <stop offset="0.5" stopColor={SUN_BEAM.light} stopOpacity="0.12" />
        <stop offset="1" stopColor={SUN_BEAM.warm} stopOpacity="0.18" />
      </linearGradient>
      <path
        fill={`url(#${id})`}
        d="M28 30H34L193.2 332.5H154.7ZM28 30H34L244.5 332.5H206ZM28 30H34L295.8 332.5H257.3Z"
      />
      {/* 볕은 후미를 따라간다. 후미 자리처럼 무대 오른쪽 22%(왼쪽에서 78%)에 붙이고, 시안 343 폭의 가운데 225.3만큼 왼쪽에 둔다 */}
      <svg x="78%" overflow="visible">
        <ellipse cx={(225.3 - 343 * 0.78).toFixed(1)} cy="331.5" rx="87.5" ry="17" fill={SUN_BEAM.patch} fillOpacity="0.22" />
      </svg>
    </g>
  );
}

const TAIL_WIGGLE = "M-2 80C-8 88-8 98-2 106M-10 76C-18 88-18 100-10 110";
const POSE_MARKS: Partial<Record<FumiPose, string>> = {
  stretch: "M2 82L-10 78M2 90H-12M2 98L-10 102M150 92H164M150 100L162 104",
  roll: `${TAIL_WIGGLE}M152 78C158 86 158 96 152 104M160 74C168 86 168 98 160 108`,
  greet: TAIL_WIGGLE,
};

/** 자세의 작은 선(Figma 252:4258, 252:4883). 기지개는 양 끝에 쭉 뻗은 선, 뒹굴기는 양 끝에 흔들 선, 마중은 꼬리 쪽 흔들 선이다. 그림 좌표는 후미 그림(156x130)과 같다 */
function PoseMarks({ pose }: { pose: FumiPose }) {
  const d = POSE_MARKS[pose];
  if (!d) return null;
  return (
    <svg className={styles.marks} viewBox="0 0 156 130" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--color-brown)" strokeWidth="2" strokeLinecap="round" />
    </svg>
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
