"use client";

import { latestEntryByDate, toLocalDate, type FriendId, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Alley } from "@/entities/pet/Alley";
import type { Expression } from "@/entities/pet/expression";
import { Pet } from "@/entities/pet/Pet";
import { skyAt } from "@/entities/pet/sky";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Yard.module.css";

/** 골목 그림 높이. 그 아래는 앞마당이다 */
const ALLEY_HEIGHT = 232;
/** 표정과 친구 한마디가 머무는 시간 */
const SHOW_MS = 2400;
const MOOD_FACE = { 1: "hard", 2: "meh", 3: "okay", 4: "good", 5: "great" } as const satisfies Record<Mood, Expression>;
/** 앞마당 낙엽 자리(무대 폭 비율, 앞마당 위에서 px)와 기울기. 쌓인 수만큼 앞에서부터 그린다 */
const LEAF_SPOTS = [
  [0.08, 52, -20],
  [0.27, 78, 30],
  [0.83, 40, 10],
  [0.9, 82, -35],
  [0.6, 90, 60],
] as const;

/**
 * 후미네 마당 무대. 오늘 화면과 같은 골목(시각에 따른 하늘, 우체통)에 후미네 집 문패, 앞마당의 짧은 후미와 말풍선,
 * 와 있는 친구, 쌓인 낙엽을 그린다. 후미를 누르면 그날 기분 표정을 잠깐 짓고, 친구를 누르면 친구가 손글씨로 한마디 한다
 */
export function YardStage({
  now,
  speech,
  asleep,
  sulky,
  leaves,
  visitor,
  friendLine,
}: {
  now: Date;
  speech: string;
  asleep: boolean;
  sulky: boolean;
  leaves: number;
  visitor: FriendId | null;
  friendLine: (friend: FriendId) => string;
}) {
  const t = useTranslations("yard");
  const tName = useTranslations("character");
  const entries = useAppStore((s) => s.entries);
  const todayMood = useMemo(() => latestEntryByDate(entries).get(toLocalDate(now))?.mood ?? null, [entries, now]);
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

  const face: Expression = asleep ? "sleep" : tapped ? (todayMood ? MOOD_FACE[todayMood] : "okay") : sulky ? "meh" : "good";
  return (
    <section className={styles.stage} aria-label={t("stage.label")}>
      <div className={styles.alley}>
        <Alley sky={skyAt(now)} height={ALLEY_HEIGHT} homeDark={asleep} />
        <span className={styles.homePlate} aria-hidden="true">
          {t("stage.home")}
        </span>
      </div>
      <div className={styles.front} aria-hidden="true">
        {LEAF_SPOTS.slice(0, leaves).map(([x, y, turn]) => (
          <svg key={`${x}`} className={styles.leaf} style={{ left: `${x * 100}%`, top: y, rotate: `${turn}deg` }} width="14" height="9" viewBox="0 0 14 9">
            <path d="M1 4.5C4 0.5 10 0.5 13 4.5C10 8.5 4 8.5 1 4.5Z M1 4.5H12" fill="var(--color-gift)" stroke="var(--color-brown)" strokeWidth="1.2" strokeLinejoin="round" />
          </svg>
        ))}
      </div>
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
      <button type="button" className={styles.fumi} onClick={() => setTapped(true)} aria-label={t("stage.fumi")} data-press data-face={face}>
        <Pet links={[]} moodColor="var(--color-mood-4)" expression={face} />
      </button>
    </section>
  );
}
