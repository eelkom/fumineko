"use client";

import { localDateToDate } from "@nobinobi/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { lastSevenDays, moodColor } from "./selectors";
import styles from "./Today.module.css";

/** 날짜가 맨 위에 오는 사진 일기형 머리말과 최근 7일 줄 */
export function TodayHeader() {
  const t = useTranslations();
  const format = useFormatter();
  const today = useAppStore((s) => s.today);
  const entries = useAppStore((s) => s.entries);
  const days = useMemo(() => lastSevenDays(entries, today), [entries, today]);

  return (
    <header className={styles.header}>
      <p className={styles.brand}>{t("meta.name")}</p>
      <h1 className={styles.date}>{format.dateTime(localDateToDate(today), { month: "long", day: "numeric", weekday: "long" })}</h1>
      <ol className={styles.week} aria-label={t("today.week")}>
        {days.map(({ date, mood }) => {
          const d = localDateToDate(date);
          const label = [format.dateTime(d, { month: "long", day: "numeric", weekday: "short" }), mood ? t(`mood.${mood}`) : null].filter(Boolean).join(", ");
          return (
            <li key={date} className={date === today ? styles.dayToday : styles.day} aria-current={date === today ? "date" : undefined}>
              <span className={styles.srOnly}>{label}</span>
              <span aria-hidden="true">{format.dateTime(d, { weekday: "narrow" })}</span>
              <b aria-hidden="true">{d.getDate()}</b>
              <i aria-hidden="true" style={mood ? { background: moodColor(mood) } : undefined} />
            </li>
          );
        })}
      </ol>
    </header>
  );
}
