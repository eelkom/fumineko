"use client";

import { addDays, localDateToDate, monthlyReport, notesEnabled, type DayCell, type LocalDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayDetail } from "./DayDetail";
import { SleepEyes } from "./DayMark";
import { MoodLegend } from "./MoodLegend";
import { useDayLabel } from "./useDayLabel";
import styles from "./Report.module.css";

const TAIL = "M19 15 C11 14 6 9 4 2";
const WEEK_DAYS = 7;

/** 달력에서 누를 수 있는 칸. 기록한 날과 쉬었던 날만 그날을 다시 본다 */
const isPickable = (cell: DayCell): boolean => cell.state === "recorded" || cell.state === "rested";

/**
 * 이번 달 달력. 월요일에 시작하고, 1일 칸에 꼬리, 말일 칸에 지금 캐릭터의 얼굴이 붙어 한 달이 한 마리로 이어진다.
 * 기록한 날과 쉬었던 날을 누르면 아래 칸에 그날 기분과 쪽지(또는 쉬었던 날 한 줄)가 보인다.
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
  // 처음엔 오늘이 골라져 있다. 오늘 기록이 없으면 안내만 보인다
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const selected = report.days.find((d) => d.date === (picked ?? today)) ?? null;
  const shown = selected && isPickable(selected) ? selected : null;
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
      <Calendar days={report.days} leadingBlanks={report.leadingBlanks} today={today} selected={shown?.date ?? null} onPick={setPicked} />
      <MoodLegend counts={report.moodCounts} />
      <DayDetail cell={shown} notesOn={notesOn} />
      <p className={styles.wordmark} aria-hidden="true">
        {tMeta("wordmark")}
      </p>
    </article>
  );
}

interface CalendarProps {
  days: readonly DayCell[];
  leadingBlanks: number;
  today: LocalDate;
  selected: LocalDate | null;
  onPick: (date: LocalDate) => void;
}

function Calendar(props: CalendarProps) {
  const { days, leadingBlanks, today, selected, onPick } = props;
  const t = useTranslations("report");
  const format = useFormatter();
  const dayLabel = useDayLabel();
  const character = useCharacter();
  // 요일 머리는 이 달 첫 월요일부터 일곱 날의 좁은 요일 이름
  const firstMonday = addDays(days[0]?.date ?? today, -leadingBlanks);
  const weekdays = Array.from({ length: WEEK_DAYS }, (_, i) => format.dateTime(localDateToDate(addDays(firstMonday, i)), { weekday: "narrow" }));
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
          const col = (leadingBlanks + i) % WEEK_DAYS;
          const isRowStart = col === 0 || i === 0;
          const isRowEnd = col === WEEK_DAYS - 1 || i === last;
          const edge = [isRowStart && styles.rowStart, isRowEnd && styles.rowEnd].filter(Boolean).join(" ");
          const face = <DayFace cell={cell} day={day} edge={edge} />;
          const pickable = isPickable(cell);
          return (
            <li key={cell.date} className={styles.calCell} aria-current={cell.date === today ? "date" : undefined}>
              {pickable ? (
                <button type="button" className={styles.calButton} aria-label={dayLabel(cell)} aria-pressed={selected === cell.date} onClick={() => onPick(cell.date)}>
                  {face}
                </button>
              ) : (
                <span className={styles.calStatic} role="img" aria-label={dayLabel(cell)}>
                  {face}
                </span>
              )}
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
        <SleepEyes />
      </span>
    );
  return (
    <span className={`${cell.state === "today" ? styles.calToday : styles.calEmpty} ${edge}`} data-day={day} aria-hidden="true" />
  );
}
