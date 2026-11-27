"use client";

import { addMonths, arrivalDate, localDateToDate, monthlyReport, MOODS, notesEnabled, yearLettersEnabled, type LocalDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayDetail } from "./DayDetail";
import { pickShownDay } from "./pickDay";
import { Road } from "./Road";
import { WallCalendar } from "./WallCalendar";
import { Chevron } from "./Chevron";
import styles from "./Report.module.css";

/**
 * 돌아보기 월간. "11월의 후미" 담장 달력과 그달 맡긴 편지 수 한 줄, 그달 나온 기분 이름, 고른 날의 쪽지.
 * 처음 열면 오늘을, 오늘이 비었으면 가장 최근 기록한 날을 고른다. 지난달은 화살표로 보고, 이번 달에서는 다음 달로 가지 않는다.
 */
export function MonthlyCard() {
  const t = useTranslations("report");
  const tMood = useTranslations("mood");
  const format = useFormatter();
  const name = useCharacterName();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const today = useAppStore((s) => s.today);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const yearLetters = useAppStore((s) => yearLettersEnabled(s.profiles));
  const [offset, setOffset] = useState(0);
  const shownMonth = addMonths(today, offset);
  const report = useMemo(() => monthlyReport({ entries, segments, timers, yearLetters }, today, shownMonth), [entries, segments, timers, yearLetters, today, shownMonth]);
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const shown = pickShownDay(report.days, picked, today);
  const todayEntry = report.days.find((d) => d.date === today);
  const seal = todayEntry?.state === "recorded" ? linkColor(todayEntry.mood) : null;
  const titleId = useId();
  // 올해가 아닌 달은 연도를 붙여 이번 달과 헷갈리지 않게 한다
  const sameYear = report.start.slice(0, 4) === today.slice(0, 4);
  const month = format.dateTime(localDateToDate(report.start), sameYear ? { month: "long" } : { year: "numeric", month: "long" });
  // 후미가 온 달보다 앞으로는 넘기지 않는다
  const arrived = useMemo(() => arrivalDate({ entries, segments }, today), [entries, segments, today]);
  const canGoPrev = arrived < report.start;
  const moods = MOODS.filter((_, i) => (report.moodCounts[i] ?? 0) > 0);
  // 이번 달에서는 다음 달로 가지 않는다
  const canGoNext = offset < 0;
  const go = (next: number) => {
    setOffset(next);
    setPicked(null);
  };

  return (
    <article className={styles.month} aria-labelledby={titleId}>
      <div className={styles.monthHead}>
        <span className={styles.eyebrow}>{t("monthEyebrow")}</span>
        <span className={styles.arrows}>
          {canGoPrev && (
            <button type="button" className={styles.arrow} aria-label={t("prevMonth")} onClick={() => go(offset - 1)}>
              <Chevron to="prev" />
            </button>
          )}
          {canGoNext && (
            <button type="button" className={styles.arrow} aria-label={t("nextMonth")} onClick={() => go(offset + 1)}>
              <Chevron to="next" />
            </button>
          )}
        </span>
      </div>
      <h2 id={titleId} className={styles.title}>
        {t("monthName", { month, name })}
      </h2>
      <p className={styles.monthSum}>{t("letters", { n: report.recordedDays })}</p>
      <WallCalendar monthLabel={month} days={report.days} leadingBlanks={report.leadingBlanks} today={today} selected={shown?.date ?? null} seal={seal} onPick={setPicked} />
      {moods.length > 0 && (
        <ul className={styles.legend} aria-label={t("legend", { month })}>
          {moods.map((m) => (
            <li key={m}>
              <i style={{ background: linkColor(m) }} aria-hidden="true" />
              {tMood(String(m))}
            </li>
          ))}
        </ul>
      )}
      <DayDetail cell={shown} notesOn={notesOn} />
      <Road />
    </article>
  );
}
