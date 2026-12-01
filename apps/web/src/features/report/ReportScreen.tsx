"use client";

import { useTranslations } from "next-intl";
import { TabHead } from "@/shared/ui/TabHead";
import { MonthlyCard } from "./MonthlyCard";
import styles from "./Report.module.css";

/**
 * 돌아보기. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * 월간 하나다. 예전 주간 주소(`?view=week`)는 proxy.ts가 이 화면 주소로 보낸다.
 */
export function ReportScreen() {
  const t = useTranslations("report");
  return (
    <div className={styles.page}>
      <TabHead title={t("title")} />
      <MonthlyCard />
    </div>
  );
}
