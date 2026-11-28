"use client";

import { useTranslations } from "next-intl";
import { HelpLines } from "@/shared/HelpLines";
import styles from "./Me.module.css";

/** 마이페이지 "힘들 때". 기록이나 판정과 상관없이 언제나 있다 */
export function HelpSection() {
  const t = useTranslations("help");
  return (
    <section className={styles.section} aria-labelledby="me-help">
      <h2 id="me-help" className={styles.heading}>
        {t("menu")}
      </h2>
      <p className={styles.muted}>{t("menuHint")}</p>
      <HelpLines />
      <p className={styles.muted}>{t("onDevice")}</p>
    </section>
  );
}
