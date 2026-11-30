"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { localDateToDate, type LocalDate } from "@fumineko/domain";
import { useRestedOn } from "@/store/useRestToday";
import { useAppStore } from "@/store/AppStoreProvider";
import { linkColor } from "@/shared/lib/colors";
import { TopBar } from "@/shared/ui/TopBar";
import { useTodayLabel } from "@/store/useTodayLabel";
import { lastSevenDays } from "./selectors";
import styles from "./Today.module.css";

/** 날짜가 맨 위에 오는 사진 일기형 머리말과 최근 7일 줄. 기록한 날을 누르면 그날 마디로 간다 */
export function TodayHeader({ onFocusDate }: { onFocusDate: (date: LocalDate) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const todayLabel = useTodayLabel();
  const today = useAppStore((s) => s.today);
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const restedOn = useRestedOn();
  const days = useMemo(() => lastSevenDays({ entries, segments, timers, ...(restedOn ? { restedOn } : {}) }, today), [entries, segments, timers, restedOn, today]);

  return (
    <>
      <TopBar title={todayLabel} />
      <ol className={styles.week} aria-label={t("today.week")}>
        {days.map(({ date, mood, rested }) => {
          const d = localDateToDate(date);
          const state = mood ? t(`mood.${mood}`) : rested ? t("report.state.rested") : null;
          const label = [format.dateTime(d, { month: "long", day: "numeric", weekday: "short" }), state].filter(Boolean).join(", ");
          const weekday = format.dateTime(d, { weekday: "narrow" });
          return (
            <li key={date} className={date === today ? styles.dayToday : styles.day} aria-current={date === today ? "date" : undefined}>
              {mood ? (
                <button type="button" className={styles.dayButton} onClick={() => onFocusDate(date)}>
                  <DayFace label={label} weekday={weekday} day={d.getDate()} color={linkColor(mood)} />
                </button>
              ) : (
                <DayFace label={label} weekday={weekday} day={d.getDate()} rested={rested} />
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** 쉬는 날 표시. 모양이 늘 같아 한 번만 만든다 */
const MOON = (
  <svg className={styles.moon} viewBox="0 0 26 26" aria-hidden="true">
    <path d="M16 3.5 A10 10 0 1 0 22.5 18 A8 8 0 1 1 16 3.5 Z" />
  </svg>
);

/** 날짜 한 칸. 아래 표시는 기록한 날 기분 점, 쉬는 날 달, 나머지는 빈 자리다 */
function DayFace({ label, weekday, day, color, rested = false }: { label: string; weekday: string; day: number; color?: string; rested?: boolean }) {
  return (
    <>
      <span className={styles.srOnly}>{label}</span>
      <span aria-hidden="true">{weekday}</span>
      <b aria-hidden="true">{day}</b>
      {rested ? (
        MOON
      ) : (
        <i aria-hidden="true" className={color ? styles.moodDot : undefined} style={color ? { background: color } : undefined} />
      )}
    </>
  );
}
