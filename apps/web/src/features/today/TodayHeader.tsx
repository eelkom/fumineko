"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { localDateToDate, type LocalDate, type Mood } from "@fumineko/domain";
import { useRestedOn } from "@/store/useRestToday";
import { useAppStore } from "@/store/AppStoreProvider";
import { Stamp } from "@/entities/stamp/Stamp";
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
                  <DayFace label={label} weekday={weekday} day={d.getDate()} mood={mood} />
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

/** 날짜 한 칸. 아래는 기록한 날 기분 우표, 쉬어 간 날 쉼 우표, 나머지는 빈 자리(오늘만 점선)다 */
function DayFace({ label, weekday, day, mood, rested = false }: { label: string; weekday: string; day: number; mood?: Mood; rested?: boolean }) {
  const kind = mood ?? (rested ? "rest" : null);
  return (
    <>
      <span className={styles.srOnly}>{label}</span>
      <span aria-hidden="true">{weekday}</span>
      <b aria-hidden="true">{day}</b>
      {kind === null ? <i aria-hidden="true" className={styles.daySlot} /> : <Stamp kind={kind} size="M" className={styles.dayStamp} />}
    </>
  );
}
