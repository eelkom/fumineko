"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/formatLength";
import { growthSummary } from "./selectors";
import styles from "./Today.module.css";

/** 허리 길이, 연속 기록, 다음 목표까지 남은 길이 */
export function GrowthLine() {
  const t = useTranslations();
  const locale = useLocale();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const { cm, streak, goal } = useMemo(() => growthSummary(segments, entries, today), [segments, entries, today]);

  return (
    <div className={styles.growth}>
      <p className={styles.caption}>
        <span>{t("today.length", { length: formatLength(cm, locale) })}</span>
        <span>{t("today.streak", { days: streak })}</span>
      </p>
      <p className={styles.goal}>
        {goal.next
          ? t("today.goal", { name: t(`milestone.${goal.next.id}`), remaining: formatLength(goal.remainingCm, locale) })
          : t("today.allGoals")}
      </p>
      <div className={styles.bar} aria-hidden="true">
        <i style={{ transform: `scaleX(${goal.ratio})` }} />
      </div>
    </div>
  );
}
