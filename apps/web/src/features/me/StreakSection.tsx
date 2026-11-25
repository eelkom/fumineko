"use client";

import { computeStreak } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/** 연속 기록: 지금 이어진 일수와 가장 길었던 일수 */
export function StreakSection() {
  const t = useTranslations("me");
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const { current, longest } = useMemo(() => computeStreak(entries, today), [entries, today]);
  return (
    <section className={styles.section} aria-labelledby="me-streak">
      <h2 id="me-streak" className={styles.heading}>
        {t("streak")}
      </h2>
      {longest === 0 ? (
        <p className={styles.muted}>{t("streakEmpty")}</p>
      ) : (
        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>{t("current")}</dt>
            <dd className={current === 0 ? styles.restart : undefined}>{t("days", { days: current })}</dd>
          </div>
          <div className={styles.stat}>
            <dt>{t("longest")}</dt>
            <dd>{t("days", { days: longest })}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
