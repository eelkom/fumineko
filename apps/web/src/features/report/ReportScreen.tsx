"use client";

import { useTranslations } from "next-intl";
import { TopBar } from "@/shared/TopBar";
import { WeeklyCard } from "./WeeklyCard";
import styles from "./Report.module.css";

/** 리포트. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function ReportScreen() {
  const t = useTranslations("report");
  return (
    <div className={styles.page}>
      <TopBar title={t("title")} />
      <WeeklyCard />
    </div>
  );
}
