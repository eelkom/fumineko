import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import styles from "../page.module.css";

/** 웹 앱 자리. 저장소·스토어가 들어오면 읽는 동안 스켈레톤, 읽은 뒤 오늘 화면을 그린다. */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  const t = useTranslations("app");
  return (
    <main className={styles.column}>
      <p className={styles.muted}>{t("placeholder")}</p>
    </main>
  );
}
