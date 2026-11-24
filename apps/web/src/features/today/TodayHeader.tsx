"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { localDateToDate, type LocalDate } from "@nobinobi/domain";
import { useAppStore } from "@/store/AppStoreProvider";
import { linkColor } from "@/shared/colors";
import { lastSevenDays } from "./selectors";
import styles from "./Today.module.css";

/** 날짜가 맨 위에 오는 사진 일기형 머리말과 최근 7일 줄. 기록한 날을 누르면 그날 마디로 간다 */
export function TodayHeader({ onFocusDate }: { onFocusDate: (date: LocalDate) => void }) {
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
          const weekday = format.dateTime(d, { weekday: "narrow" });
          return (
            <li key={date} className={date === today ? styles.dayToday : styles.day} aria-current={date === today ? "date" : undefined}>
              {mood ? (
                <button type="button" className={styles.dayButton} onClick={() => onFocusDate(date)}>
                  <DayFace label={label} weekday={weekday} day={d.getDate()} color={linkColor(mood)} />
                </button>
              ) : (
                <DayFace label={label} weekday={weekday} day={d.getDate()} />
              )}
            </li>
          );
        })}
      </ol>
    </header>
  );
}

function DayFace({ label, weekday, day, color }: { label: string; weekday: string; day: number; color?: string }) {
  return (
    <>
      <span className={styles.srOnly}>{label}</span>
      <span aria-hidden="true">{weekday}</span>
      <b aria-hidden="true">{day}</b>
      <i aria-hidden="true" style={color ? { background: color } : undefined} />
    </>
  );
}
