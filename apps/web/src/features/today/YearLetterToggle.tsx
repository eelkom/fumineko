"use client";

import { HARD_MOOD, yearLettersEnabled, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./EntryPanel.module.css";

/** 힘들어 날에만 보이는 1년 뒤 받기. 다른 기분은 1년 뒤 늘 받으므로 묻지 않고, 1년 배달을 껐으면 켜도 오지 않으므로 보이지 않는다 */
export function YearLetterToggle({ mood, on, onChange }: { mood: Mood | null; on: boolean; onChange: (on: boolean) => void }) {
  const t = useTranslations("today");
  const lettersOn = useAppStore((s) => yearLettersEnabled(s.profiles));
  if (mood !== HARD_MOOD || !lettersOn) return null;
  return (
    <button type="button" role="switch" aria-checked={on} className={styles.toggle} onClick={() => onChange(!on)}>
      {t("yearLetter")}
      <i aria-hidden="true" />
    </button>
  );
}
