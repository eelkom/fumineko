import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { TodayScreen } from "@/features/today/TodayScreen";
import { LanguageMenu } from "@/shared/LanguageMenu";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import styles from "../page.module.css";

/** 웹 앱. 저장소를 다 읽기 전에는 스켈레톤, 읽은 뒤 오늘 화면을 그린다 */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <>
      <main className={styles.column}>
        <AppStoreProvider>
          <TodayScreen />
        </AppStoreProvider>
      </main>
      {/* 웹 앱의 언어 메뉴는 바닥글에 둔다. 저장소를 읽기 전이나 읽지 못했을 때도 보인다 */}
      <footer>
        <LanguageMenu />
      </footer>
    </>
  );
}
