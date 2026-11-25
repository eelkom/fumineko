"use client";

import { useTranslations } from "next-intl";
import { LanguageMenu } from "@/shared/LanguageMenu";
import styles from "./Me.module.css";

/** 설정: 언어 메뉴와 기록이 저장되는 곳 안내 */
export function SettingsSection() {
  const t = useTranslations();
  return (
    <section className={styles.section} aria-labelledby="me-settings">
      <h2 id="me-settings" className={styles.heading}>
        {t("me.settings")}
      </h2>
      <LanguageMenu />
      <p className={styles.muted}>{t("app.browserOnly")}</p>
    </section>
  );
}
