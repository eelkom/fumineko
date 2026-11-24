import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { TodayScreen } from "@/features/today/TodayScreen";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import styles from "../page.module.css";

/** 웹 앱. 저장소를 다 읽기 전에는 스켈레톤, 읽은 뒤 오늘 화면을 그린다 */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <main className={styles.column}>
      <AppStoreProvider>
        <TodayScreen />
      </AppStoreProvider>
    </main>
  );
}
