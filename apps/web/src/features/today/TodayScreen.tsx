"use client";

import type { LocalDate } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryPanel } from "./EntryPanel";
import { GrowthFeedback } from "./GrowthFeedback";
import { useGrowthEvent } from "./growthEvent";
import { GrowthLine } from "./GrowthLine";
import { PetStage, type DateFocus } from "./PetStage";
import { RecallCard } from "./RecallCard";
import { TodayHeader } from "./TodayHeader";
import styles from "./Today.module.css";

/** 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function TodayScreen() {
  const t = useTranslations("app");
  const segments = useAppStore((s) => s.segments);
  const growth = useGrowthEvent(segments);
  // 그날로 가라는 요청. 같은 날을 다시 눌러도 다시 가도록 번호를 붙인다
  const [focus, setFocus] = useState<DateFocus | null>(null);
  const focusDate = (date: LocalDate) => setFocus((f) => ({ date, seq: (f?.seq ?? 0) + 1 }));
  return (
    <div className={styles.screen}>
      <TodayHeader onFocusDate={focusDate} />
      <PetStage growth={growth} focus={focus} />
      <GrowthLine />
      <EntryPanel />
      <RecallCard onFocusDate={focusDate} />
      <p className={styles.storageNote}>{t("browserOnly")}</p>
      <GrowthFeedback growth={growth} />
    </div>
  );
}
