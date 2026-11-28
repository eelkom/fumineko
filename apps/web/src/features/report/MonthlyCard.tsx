"use client";

import { addMonths, arrivalDate, localDateToDate, monthlyReport, MOODS, notesEnabled, yearLettersEnabled, type LocalDate } from "@fumineko/domain";
import { useRestedOn } from "@/shared/useRestToday";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useId, useMemo, useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayDetail } from "./DayDetail";
import { pickShownDay } from "./pickDay";
import { Road } from "./Road";
import { WallCalendar } from "./WallCalendar";
import { SkyAlley } from "@/features/pet/Alley";
import { Chevron } from "./Chevron";
import { withSampleDays } from "@/shared/sampleDays";
import styles from "./Report.module.css";

// 공유 시트와 카드 그리기는 첫 진입 번들에 넣지 않는다. 이 로더는 dynamic이 쓰고, 버튼에 손가락이 닿거나 초점이 오면
// 미리 불러(같은 모듈이라 한 번만 내려받는다) 누를 때 늦지 않게 한다
const preloadMonthShareSheet = () => import("@/features/share/MonthShareSheet");
const MonthShareSheet = dynamic(preloadMonthShareSheet, { ssr: false });

const ShareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 V15 M7.5 7.5 L12 3 L16.5 7.5" />
    <path d="M8 11 H5.5 V21 H18.5 V11 H16" />
  </svg>
);

/**
 * 돌아보기 월간. "11월의 후미" 담장 달력과 그달 맡긴 편지 수 한 줄, 그달 나온 기분 이름, 고른 날의 쪽지.
 * 그달 기록이 있으면 제목 오른쪽 "카드로 공유"로 월간 카드 공유 시트를 연다.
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
  // 오늘 "오늘은 쉬기"를 눌렀으면 오늘 칸도 쉬는 날이다
  const restedOn = useRestedOn();
  const report = useMemo(() => monthlyReport({ entries, segments, timers, yearLetters, ...(restedOn ? { restedOn } : {}) }, today, shownMonth), [entries, segments, timers, yearLetters, restedOn, today, shownMonth]);
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const [sharing, setSharing] = useState(false);
  const tShare = useTranslations("monthShare");
  // 달력 칸에만 일주일 예시를 겹친다(숫자는 report로 센다)
  const days = useMemo(() => withSampleDays(report.days, entries), [report.days, entries]);
  const shown = pickShownDay(days, picked, today);
  const todayEntry = report.days.find((d) => d.date === today);
  const seal = todayEntry?.state === "recorded" ? linkColor(todayEntry.mood) : null;
  const titleId = useId();
  // 올해가 아닌 달은 연도를 붙여 이번 달과 헷갈리지 않게 한다
  const sameYear = report.start.slice(0, 4) === today.slice(0, 4);
  const month = format.dateTime(localDateToDate(report.start), sameYear ? { month: "long" } : { year: "numeric", month: "long" });
  // 후미가 온 달보다 앞으로는 넘기지 않는다
  const arrived = useMemo(() => arrivalDate({ entries, segments }, today), [entries, segments, today]);
  const canGoPrev = arrived < report.start;
  // 제목과 요약은 화면과 월간 카드가 같은 글을 쓴다
  const cardTitle = t("monthName", { month, name });
  const summary = t("letters", { n: report.recordedDays });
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
      <div className={styles.titleRow}>
        <h2 id={titleId} className={styles.title}>
          {cardTitle}
        </h2>
        {report.recordedDays > 0 && (
          <button type="button" className={styles.shareOpen} aria-haspopup="dialog" onPointerDown={preloadMonthShareSheet} onFocus={preloadMonthShareSheet} onClick={() => setSharing(true)}>
            <ShareIcon />
            {tShare("open")}
          </button>
        )}
      </div>
      <p className={styles.monthSum}>{summary}</p>
      {/* 담장 달력 뒤로 오늘 화면과 같은 하늘과 지붕선이 이어진다. 우체통은 오늘 화면에만 있다 */}
      <div className={styles.wallSky}>
        <div className={styles.wallSkyBand} aria-hidden="true">
          <SkyAlley />
        </div>
        <WallCalendar monthLabel={month} days={days} leadingBlanks={report.leadingBlanks} today={today} selected={shown?.date ?? null} seal={seal} onPick={setPicked} />
      </div>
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
      {sharing && (
        <MonthShareSheet
          report={report}
          entries={entries}
          month={month}
          title={cardTitle}
          summary={summary}
          notesOn={notesOn}
          onClose={() => setSharing(false)}
        />
      )}
      <Road />
    </article>
  );
}
