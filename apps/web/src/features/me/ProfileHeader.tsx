"use client";

import { daysTogether, firstMetOn, localDateToDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { LEAD, useCompanion } from "@/features/pet/useCharacter";
import { useCharacterName, useCompanionName } from "@/features/pet/useCharacterName";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/**
 * 후미 탭 머리. 후미 얼굴과 이름, 함께한 날(봉투를 보낸 날 수, 쌓이기만 한다), 처음 만난 날, 짝꿍.
 * 연속 일수와 가장 길었던 일수는 보이지 않는다
 */
export function ProfileHeader() {
  const t = useTranslations();
  const format = useFormatter();
  const name = useCharacterName();
  const companion = useCompanion();
  const companionName = useCompanionName(companion);
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const days = useMemo(() => daysTogether(entries), [entries]);
  const firstMet = useMemo(() => firstMetOn(segments), [segments]);
  const firstMetLabel = firstMet ? format.dateTime(localDateToDate(firstMet), { month: "long", day: "numeric" }) : null;
  return (
    <header className={styles.profile}>
      <CharacterFace character={LEAD} size={64} />
      <div>
        <h1 className={styles.profileName}>{name}</h1>
        <ul className={styles.profileFacts}>
          <li>{t.rich("me.together", { n: days, b: (chunks) => <b>{chunks}</b> })}</li>
          {firstMetLabel && <li>{t("me.firstMet", { date: firstMetLabel })}</li>}
          {companionName && <li>{t("today.companion", { name: companionName })}</li>}
        </ul>
      </div>
    </header>
  );
}
