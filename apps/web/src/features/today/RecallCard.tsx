"use client";

import { pickRecall, type LocalDate } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { moodColor } from "./selectors";
import styles from "./RecallCard.module.css";

/**
 * 지난 오늘의 한 줄. 1년 전, 한 달 전, 일주일 전 순서로 한 줄을 남긴 날을 하나 보여 준다(규칙은 도메인 pickRecall).
 * 누르면 그날 마디로 간다. 보여 줄 한 줄이 없으면 아무것도 그리지 않는다.
 */
export function RecallCard({ onFocusDate }: { onFocusDate: (date: LocalDate) => void }) {
  const t = useTranslations();
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const recall = useMemo(() => pickRecall(entries, today), [entries, today]);
  if (!recall) return null;
  const { kind, date, entry } = recall;
  return (
    <button type="button" className={styles.recall} style={{ borderLeftColor: moodColor(entry.mood) }} onClick={() => onFocusDate(date)}>
      <span className={styles.when}>{t("recall.label", { when: t(`recall.${kind}`), mood: t(`mood.${entry.mood}`) })}</span>
      <span className={styles.note}>“{entry.note}”</span>
    </button>
  );
}
