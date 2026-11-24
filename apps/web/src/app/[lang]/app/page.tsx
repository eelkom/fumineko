import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import styles from "../page.module.css";

/** 웹 앱. 저장소를 다 읽기 전에는 스켈레톤, 읽은 뒤 화면을 그린다 */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  const t = useTranslations("app");
  return (
    <main className={styles.column}>
      <AppStoreProvider>
        <p className={styles.muted}>{t("placeholder")}</p>
      </AppStoreProvider>
    </main>
  );
}
