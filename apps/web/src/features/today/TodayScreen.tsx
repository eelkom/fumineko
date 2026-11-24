"use client";

import { useTranslations } from "next-intl";
import { EntryPanel } from "./EntryPanel";
import { GrowthLine } from "./GrowthLine";
import { PetStage } from "./PetStage";
import { TodayHeader } from "./TodayHeader";
import styles from "./Today.module.css";

/** 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function TodayScreen() {
  const t = useTranslations("app");
  return (
    <div className={styles.screen}>
      <TodayHeader />
      <PetStage />
      <GrowthLine />
      <EntryPanel />
      <p className={styles.storageNote}>{t("browserOnly")}</p>
    </div>
  );
}
