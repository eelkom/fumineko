"use client";

import { addDays, localDateToDate, monthlyReport, notesEnabled, type DayCell, type LocalDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { SLEEP_EYES } from "./DayMark";
import { MoodLegend } from "./MoodLegend";
import { useDayLabel } from "./useDayLabel";
import styles from "./Report.module.css";

const TAIL = "M19 15 C11 14 6 9 4 2";

/**
 * 이번 달 달력. 월요일에 시작하고, 1일 칸에 꼬리, 말일 칸에 지금 캐릭터의 얼굴이 붙어 한 달이 한 마리로 이어진다.
 */
export function MonthlyCard() {
  const t = useTranslations("report");
  const tMeta = useTranslations("meta");
  const format = useFormatter();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const today = useAppStore((s) => s.today);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const report = useMemo(() => monthlyReport({ entries, segments, timers }, today), [entries, segments, timers, today]);
  const titleId = useId();
  const month = format.dateTime(localDateToDate(report.start), { year: "numeric", month: "long" });

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <p className={styles.eyebrow}>
        <span>{t("monthly")}</span>
        <span>{month}</span>
      </p>
      <h2 id={titleId} className={styles.title}>
        {t("monthTitle")}
      </h2>
      <p className={styles.monthSum}>
        <span>
          {t("recordedDays")} <b>{t("recordedDaysValue", { n: report.recordedDays })}</b>
        </span>
        {notesOn ? (
          <span>
            {t("notes")} <b>{t("notesValue", { n: report.noteCount })}</b>
          </span>
        ) : null}
      </p>
      <Calendar days={report.days} leadingBlanks={report.leadingBlanks} today={today} />
      <MoodLegend counts={report.moodCounts} />
      <p className={styles.wordmark} aria-hidden="true">
        {tMeta("wordmark")}
      </p>
    </article>
  );
}

function Calendar(props: { days: readonly DayCell[]; leadingBlanks: number; today: LocalDate }) {
  const { days, leadingBlanks, today } = props;
  const t = useTranslations("report");
  const format = useFormatter();
  const dayLabel = useDayLabel();
  const character = useCharacter();
  // 요일 머리는 이 달 첫 월요일부터 일곱 날의 좁은 요일 이름
  const firstMonday = addDays(days[0]?.date ?? today, -leadingBlanks);
  const weekdays = Array.from({ length: 7 }, (_, i) => format.dateTime(localDateToDate(addDays(firstMonday, i)), { weekday: "narrow" }));
  const last = days.length - 1;
  return (
    <div className={styles.calendar}>
      <div className={styles.calWeek} aria-hidden="true">
        {weekdays.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>
      <ol className={styles.calGrid} aria-label={t("calendar")}>
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden="true" />
        ))}
        {days.map((cell, i) => {
          const day = Number(cell.date.slice(8));
          const ends = (
            <>
              {i === 0 && (
                <svg className={styles.tail} viewBox="0 0 20 34" aria-hidden="true">
                  <path d={TAIL} />
                </svg>
              )}
              {i === last && (
                <span className={styles.face} aria-hidden="true">
                  <CharacterFace character={character} size={40} />
                </span>
              )}
            </>
          );
          // 줄의 처음과 끝 칸은 몸의 끝처럼 둥글게 막는다
          const col = (leadingBlanks + i) % 7;
          const edge = [col === 0 || i === 0 ? styles.rowStart : "", col === 6 || i === last ? styles.rowEnd : ""].join(" ");
          const face = <DayFace cell={cell} day={day} edge={edge} />;
          return (
            <li key={cell.date} className={styles.calCell} aria-current={cell.date === today ? "date" : undefined}>
              <span className={styles.calStatic} role="img" aria-label={dayLabel(cell)}>
                {face}
              </span>
              {ends}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * 칸 얼굴. 기록한 날은 기분 색 위 날짜, 쉬었던 날은 잠자는 눈, 나머지는 날짜만.
 * 날짜 숫자는 CSS로 그린다. 칸 이름("11월 26일 목요일, 좋아")이 숫자를 품어 화면 읽기가 숫자를 두 번 읽지 않게 한다.
 */
function DayFace({ cell, day, edge }: { cell: DayCell; day: number; edge: string }) {
  if (cell.state === "recorded")
    return (
      <span className={`${styles.calRecorded} ${edge}`} style={{ background: linkColor(cell.mood) }} data-day={day} aria-hidden="true" />
    );
  if (cell.state === "rested")
    return (
      <span className={`${styles.calRested} ${edge}`} aria-hidden="true">
        <svg viewBox="0 0 16 7">
          <path d={SLEEP_EYES} />
        </svg>
      </span>
    );
  return (
    <span className={`${cell.state === "today" ? styles.calToday : styles.calEmpty} ${edge}`} data-day={day} aria-hidden="true" />
  );
}
