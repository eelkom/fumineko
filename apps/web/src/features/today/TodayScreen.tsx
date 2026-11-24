"use client";

import { useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryPanel } from "./EntryPanel";
import { GrowthFeedback } from "./GrowthFeedback";
import { useGrowthEvent } from "./growthEvent";
import { GrowthLine } from "./GrowthLine";
import { PetStage } from "./PetStage";
import { TodayHeader } from "./TodayHeader";
import styles from "./Today.module.css";

/** 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function TodayScreen() {
  const t = useTranslations("app");
  const segments = useAppStore((s) => s.segments);
  const growth = useGrowthEvent(segments);
  return (
    <div className={styles.screen}>
      <TodayHeader />
      <PetStage growth={growth} />
      <GrowthLine />
      <EntryPanel />
      <p className={styles.storageNote}>{t("browserOnly")}</p>
      <GrowthFeedback growth={growth} />
    </div>
  );
}
