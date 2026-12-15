"use client";

import type { FriendId, FumiPose, Mood, Wear } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import { Alley, YARD_ALLEY } from "@/entities/pet/Alley";
import { SUN_BEAM } from "@/entities/pet/alleyArt";
import { petWear } from "@/entities/pet/decorArt";
import { HomeMark } from "@/entities/pet/HomeMark";
import type { Expression } from "@/entities/pet/expression";
import { Pet } from "@/entities/pet/Pet";
import { SpeechBubble } from "@/entities/pet/SpeechBubble";
import { LazyYardWeather } from "@/entities/pet/LazyYardWeather";
import { skyAt } from "@/entities/pet/sky";
import { POSE_FACE } from "@/entities/pet/poseFace";
import { useBriefCount } from "./useBriefCount";
import { useRub } from "./useRub";
import styles from "./Yard.module.css";

/** 친구 그림은 친구가 온 날에만 받는다 */
const YardFriendArt = dynamic(() => import("@/entities/pet/YardFriendArt"), { ssr: false });

/** 마당 앞뜰의 땅 선. 마당 테마의 눈과 꽃잎이 이 선에서 사라진다 */
const YARD_GROUND = 322;
/** 표정과 친구 한마디가 머무는 시간 */
const SHOW_MS = 2400;
/** 누른 후미의 대답이 머무는 시간. 두 줄을 천천히 읽을 만큼이다 */
const ANSWER_MS = 5000;

/** 후미 표정. 자는 동안은 늘 자는 얼굴이고(누르면 뒤척이기만 한다), 쓰다듬는 동안은 좋은 얼굴, 누른 뒤 잠깐은 활짝 웃는 얼굴(힘든 날에는 잔잔하게 웃는 얼굴), 그 밖에는 자세의 얼굴이다 */
function faceOf({ pose, tapped, purring, todayMood }: { pose: FumiPose; tapped: boolean; purring: boolean; todayMood: Mood | null }): Expression {
  if (pose === "sleep") return "sleep";
  if (purring) return "good";
  const hardDay = todayMood === 1;
  if (tapped) return hardDay ? "good" : "great";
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
 * 와 있는 친구(소바는 후미 등 위, 포테는 우체통 옆, 유즈는 담장 위. 셋이 모이는 날 유즈는 포테 왼편으로 비킨다), 쌓인 낙엽을 그린다. 후미는 시간대와 그날 봉투로 정한 자세로 있다. 후미를 누르면 웃으며 작게 뛰고 말풍선으로 잠깐 대답하며, 문지르거나 쓰다듬기 아이콘을 누르면(purring) 골골한다. 자는 동안은 어느 쪽이든 뒤척이기만 하고,
 * 문질러도 쓰다듬은 것으로 세지 않는다. 친구를 누르면 친구가 손글씨로 한마디 한다
 */
export function YardStage({
  now,
  speech,
  answer,
  pose,
  headTurn,
  leaves,
  visitors,
  regular = false,
  wear = {},
  todayMood,
  friendLine,
  petted = false,
  onStroke,
  onRub,
  still = false,
}: {
  now: Date;
  /** 후미가 먼저 건 말. 없으면 빈 글이고 말풍선이 없다 */
  speech: string;
  /** 깨어 있는 후미를 누르면 잠깐 하는 대답. 빈 글이면 말없이 웃기만 한다 */
  answer: string;
  pose: FumiPose;
  /** 고개 움직이기가 열렸는가. 열리면 문지르는 동안 손가락 쪽으로 고개를 돌린다 */
  headTurn: boolean;
  leaves: number;
  visitors: readonly FriendId[];
  /** 단골이면 시간대 하늘 효과(아침 해돋이, 낮 햇살, 저녁 노을, 밤 연보라)를 더한다 */
  regular?: boolean;
  /** 지금 보이는 옷(단골이 입힌 것). 짧은 후미가 입는다 */
  wear?: Wear;
  todayMood: Mood | null;
  friendLine: (friend: FriendId) => string;
  /** 쓰다듬는 중인가. 무대를 문지르거나 쓰다듬기 아이콘을 누르면 켜진다 */
  petted?: boolean;
  /** 문지르는 동안 되풀이해 부른다. 골골을 켜고 이어 간다 */
  onStroke?: () => void;
  /** 깨어 있는 후미를 한 번 쓰다듬었을 때 부른다 */
  onRub?: () => void;
  /** 카드에 옮기려고 숨겨 그리는 판. 말풍선과 한마디 없이 지금 자세 그대로 멈춰 있고, 누를 수도 읽힐 수도 없다 */
  still?: boolean;
}) {
  const t = useTranslations("yard");
  const tName = useTranslations("character");
  /** 웃는 동안 누른 횟수. 0이면 웃지 않는다. 누를 때마다 다시 뛰고 다시 잰다 */
  const [taps, smile] = useBriefCount(SHOW_MS);
  const tapped = taps > 0;
  /** 대답하는 동안 누른 횟수. 0이면 대답하지 않는다. 누를 때마다 다시 잰다 */
  const [asks, reply] = useBriefCount(ANSWER_MS);
  const [talking, setTalking] = useState<FriendId | null>(null);
  useEffect(() => {
    if (!talking) return;
    const timer = setTimeout(() => setTalking(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [talking]);

  const asleep = pose === "sleep";
  // 대답하는 동안은 먼저 건 말 자리에 대답이 온다. 대답하다 잠들면 잘 자라는 말이 먼저다
  const answering = asks > 0 && !asleep && answer !== "";
  /** 후미 뒤에 서 있는 친구(포테, 유즈) */
  const standing = visitors.filter((f) => f !== "soba");
  /** 서 있는 친구의 얼굴을 덮지 않게 말풍선이 비키는 자리. 하나면 왼쪽으로 좁게, 모이는 날은 친구들 머리 위로 */
  const aside = standing.length === 0 ? undefined : standing.length > 1 ? "above" : "left";
  // 마중 나온 후미는 친구 왼쪽이라 말풍선이 바로 위에 뜬다
  const tail = aside === "above" ? "none" : aside === "left" && pose !== "greet" ? "reach" : "mouth";
  // 골골하는 동안은 말풍선을 거두고 손글씨 "골골"만 보인다. 끝나면 하던 말이 돌아온다
  const line = petted && !asleep ? "" : answering ? answer : speech;
  const rub = useRub({ onStroke: () => onStroke?.(), onRub: () => !asleep && onRub?.() });
  // 자는 후미는 만져도 깨지 않고 뒤척이기만 한다
  const stirring = asleep && (tapped || petted);
  const purring = petted && !asleep;
  const hopping = tapped && !asleep && !purring;
  // 이름이 다른 같은 모션을 번갈아 써야 웃는 동안 다시 눌러도 처음부터 뛴다
  const hop = taps % 2 ? "a" : "b";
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
    <section className={styles.stage} data-pose={pose} data-yard={wear.yard} aria-label={still ? undefined : t("stage.label")} aria-hidden={still || undefined} inert={still || undefined}>
      <div className={styles.alley}>
        <Alley sky={sky} height={YARD_ALLEY.height} groundInset={YARD_ALLEY.groundInset} homeDark={asleep} glow={regular} />
      </div>
      <svg className={styles.yardArt} aria-hidden="true">
        {regular && sky === "day" && <SunBeams />}
        <line x1="0" x2="100%" y1={YARD_GROUND} y2={YARD_GROUND} stroke="var(--color-brown)" strokeWidth="2.1" />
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
      {!still && (
        // 말풍선이 없을 때도 자리를 두어, 누른 뒤 새로 뜬 대답을 화면 낭독기가 읽는다
        <div aria-live="polite">
          {line && (
            <div className={styles.bubbleSpot} data-aside={aside}>
              <SpeechBubble text={line} tail={tail} fitKey={`${aside} ${pose}`} />
            </div>
          )}
        </div>
      )}
      {standing.map(spot)}
      <div className={styles.fumiSpot}>
        <button
          type="button"
          className={styles.fumi}
          onClick={() => {
            // 골골하는 동안 누른 것은 세지 않는다. 세면 골골이 끝난 뒤 혼자 뛴다
            if (rub.consumeRubbed() || purring) return;
            smile();
            if (!asleep) reply();
          }}
          {...rub.handlers}
          aria-label={t("stage.fumi")}
          data-press
          data-face={face}
          data-pose={pose}
          data-purr={purring ? "" : undefined}
          data-turn={turning ? "" : undefined}
          data-stir={stirring ? "" : undefined}
          data-hop={hopping ? hop : undefined}
        >
          <PoseMarks pose={pose} />
          <Pet links={[]} moodColor="var(--color-mood-4)" expression={face} wear={petWear(wear)} />
        </button>
        {visitors.includes("soba") && spot("soba")}
        {/* 꾸벅은 말풍선과 같은 자리라 말이 없을 때만 쓴다 */}
        {!line && pose === "doze" && !tapped && !purring && <span className={styles.poseWord} aria-hidden="true">{t("stage.doze")}</span>}
        {purring && <span className={styles.poseWord} aria-hidden="true">{t("stage.purr")}</span>}
      </div>
      {wear.yard && <LazyYardWeather theme={wear.yard} ground={YARD_GROUND} />}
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
