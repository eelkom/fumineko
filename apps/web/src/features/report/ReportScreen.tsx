"use client";

import { useTranslations } from "next-intl";
import { TabHead } from "@/shared/ui/TabHead";
import { MonthlyCard } from "./MonthlyCard";
import { RecordRows } from "./RecordRows";
import styles from "./Report.module.css";

/**
 * 돌아보기. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * 월간 하나이고, 맨 아래에 받은 답장과 보낸 봉투 목록으로 가는 줄이 있다. 예전 주간 주소(`?view=week`)는 proxy.ts가 이 화면 주소로 보낸다.
 */
export function ReportScreen() {
  const t = useTranslations("report");
  return (
    <div className={styles.page}>
      <TabHead title={t("title")} />
      <MonthlyCard />
      <RecordRows />
    </div>
  );
}
