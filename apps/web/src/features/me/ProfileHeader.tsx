"use client";

import { daysTogether, firstMetOn, localDateToDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/**
 * 후미 탭 소개. 후미 얼굴과 이름, 함께한 날(봉투를 보낸 날 수, 쌓이기만 한다), 처음 만난 날.
 * 연속 일수와 가장 길었던 일수는 보이지 않는다
 */
export function ProfileHeader() {
  const t = useTranslations();
  const format = useFormatter();
  const name = useCharacterName();
  const nameId = useId();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const days = useMemo(() => daysTogether(entries), [entries]);
  const firstMet = useMemo(() => firstMetOn(segments), [segments]);
  const firstMetLabel = firstMet ? format.dateTime(localDateToDate(firstMet), { month: "long", day: "numeric" }) : null;
  return (
    <section className={styles.profile} aria-labelledby={nameId}>
      <CharacterFace character={LEAD} size={64} />
      <div>
        <h2 id={nameId} className={styles.profileName}>{name}</h2>
        <ul className={styles.profileFacts}>
          <li>{t.rich("me.together", { n: days, b: (chunks) => <b>{chunks}</b> })}</li>
          {firstMetLabel && <li>{t("me.firstMet", { date: firstMetLabel })}</li>}
        </ul>
      </div>
    </section>
  );
}
