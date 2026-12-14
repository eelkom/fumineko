"use client";

import { addMonths, arrivalDate, countRested, localDateToDate, monthlyReport, MOODS, notesEnabled, withSampleDays, type LocalDate } from "@fumineko/domain";
import { useRestedOn } from "@/store/useRestToday";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useId, useMemo, useState } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { Stamp } from "@/entities/stamp/Stamp";
import { appPath } from "@/shared/lib/appPaths";
import { linkColor } from "@/shared/lib/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayDetail, type EmptyMonth } from "./DayDetail";
import { pickShownDay } from "./pickDay";
import { Road } from "./Road";
import { WallCalendar, WallCardArt } from "./WallCalendar";
import { LEAD } from "@/entities/pet/useCharacter";
import { useMonthSwipe } from "./useMonthSwipe";
import { Chevron } from "./Chevron";
import styles from "./Report.module.css";

// 공유 시트와 카드 그리기는 첫 진입 번들에 넣지 않는다. 이 로더는 dynamic이 쓰고, 버튼에 손가락이 닿거나 초점이 오면
// 미리 불러(같은 모듈이라 한 번만 내려받는다) 누를 때 늦지 않게 한다
const preloadMonthShareSheet = () => import("@/entities/share/MonthShareSheet");
const MonthShareSheet = dynamic(preloadMonthShareSheet, { ssr: false });

const ShareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 V15 M7.5 7.5 L12 3 L16.5 7.5" />
    <path d="M8 11 H5.5 V21 H18.5 V11 H16" />
  </svg>
);

/** 요약 줄 오른쪽 "카드로 공유". onOpen이 없으면(공유할 쪽지가 없는 달) 같은 자리에서 흐리게 막힌다 */
function ShareOpenButton({ onOpen }: { onOpen: (() => void) | null }) {
  const label = useTranslations("monthShare")("open");
  if (onOpen === null) {
    return (
      <button type="button" className={styles.shareOpen} aria-disabled="true">
        <ShareIcon />
        {label}
      </button>
    );
  }
  return (
    <button type="button" className={styles.shareOpen} aria-haspopup="dialog" onPointerDown={preloadMonthShareSheet} onFocus={preloadMonthShareSheet} onClick={onOpen}>
      <ShareIcon />
      {label}
    </button>
  );
}

/**
 * 돌아보기 월간. "11월의 후미" 머리와 지난 달, 다음 달 버튼, 그달 맡긴 편지 수 한 줄, 담장 달력, 그달 나온 기분과 날 수, 고른 날의 쪽지.
 * 요약 줄 오른쪽 "카드로 공유"는 그달 기록이 있으면 월간 카드 공유 시트를 열고, 없으면 같은 자리에서 흐리게 막힌다.
 * 맡긴 편지가 없는 달도 줄의 자리가 같다. 범례 줄은 비운 채 높이를 지키고, 쪽지 자리에는 후미의 빈 달 말이 온다.
 * 처음 열면 오늘을, 오늘이 비었으면 가장 최근 기록한 날을 고른다. 후미가 온 달보다 앞으로, 이번 달보다 뒤로는 넘기지 않는다.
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
  const [offset, setOffset] = useState(0);
  const shownMonth = addMonths(today, offset);
  // 오늘 "오늘은 쉬기"를 눌렀으면 오늘 칸도 쉬는 날이다
  const restedOn = useRestedOn();
  // 1년 배달이 화면에 없으므로 오늘 화면처럼 첫날 쪽지도 약속이 아닌 쪽지로 고른다
  const report = useMemo(() => monthlyReport({ entries, segments, timers, yearLetters: false, ...(restedOn ? { restedOn } : {}) }, today, shownMonth), [entries, segments, timers, restedOn, today, shownMonth]);
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const [sharing, setSharing] = useState(false);
  // 달력 칸에만 일주일 예시를 겹친다(숫자는 report로 센다)
  const days = useMemo(() => withSampleDays(report.days, entries), [report.days, entries]);
  // 맡긴 편지(예시 제외)가 없는 달. 달력에서 날을 고르기 전에는 쪽지 자리에 후미의 빈 달 말이 온다
  const noLetters = report.recordedDays === 0;
  const showEmptyNote = noLetters && picked === null;
  const shown = showEmptyNote ? null : pickShownDay(days, picked, today);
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
  // 범례: 그달 나온 기분과 그 기분의 날 수
  const moods = MOODS.map((mood, i) => ({ mood, days: report.moodCounts[i] ?? 0 })).filter(({ days }) => days > 0);
  // 범례 끝 쉰 날 수는 보이는 달력 칸(예시 우표를 겹친 칸)으로 센다
  const rested = countRested(days);
  // 이번 달에서는 다음 달로 가지 않는다
  const canGoNext = offset < 0;
  const locale = useLocale();
  const isThisMonth = offset === 0;
  // 오늘 봉투도 "오늘은 쉬기"도 아직일 때만 오늘 화면으로 안내한다
  const canSendToday = isThisMonth && todayEntry?.state === "today";
  const emptyMonth: EmptyMonth | null = showEmptyNote ? { month, tone: isThisMonth ? "now" : "past", sendHref: canSendToday ? appPath(locale, "/app") : null } : null;
  const go = (next: number) => {
    setOffset(next);
    setPicked(null);
  };
  // 막힌 버튼은 눌러도 그 달에 머문다
  const goPrev = () => {
    if (canGoPrev) go(offset - 1);
  };
  const goNext = () => {
    if (canGoNext) go(offset + 1);
  };
  // 담장 달력을 오른쪽으로 밀면 지난 달, 왼쪽으로 밀면 다음 달. 막힌 달에서는 버튼처럼 그 달에 머문다. 밀고 뗀 자리의 칸은 눌리지 않는다
  const swipe = useMonthSwipe((to) => (to === "prev" ? goPrev() : goNext()));

  return (
    <article className={styles.month} aria-labelledby={titleId}>
      <div className={styles.monthHead}>
        <h2 id={titleId} className={styles.title}>
          {cardTitle}
        </h2>
        {/* 끝 달에서도 두 버튼 자리를 지키고 막기만 한다. 누르던 버튼에서 초점이 빠지지 않게 disabled 대신 aria-disabled */}
        <span className={styles.arrows}>
          <button type="button" className={styles.arrow} aria-label={t("prevMonth")} aria-disabled={!canGoPrev} onClick={goPrev}>
            <Chevron to="prev" />
          </button>
          <button type="button" className={styles.arrow} aria-label={t("nextMonth")} aria-disabled={!canGoNext} onClick={goNext}>
            <Chevron to="next" />
          </button>
        </span>
      </div>
      <div className={styles.summaryRow} data-mark="summary">
        <p className={styles.monthSum}>{summary}</p>
        <ShareOpenButton onOpen={noLetters ? null : () => setSharing(true)} />
      </div>
      <div className={styles.calendar} {...swipe}>
        <WallCalendar monthLabel={month} days={days} leadingBlanks={report.leadingBlanks} today={today} selected={shown?.date ?? null} seal={seal} onPick={setPicked} />
      </div>
      {/* 범례 끝에는 그달 쉬어 간 날(쉼 우표)의 수가 온다. 기분이 하나도 없는 달은 줄 높이만 지키고 쉬어 간 날도 세지 않는다 */}
      {moods.length > 0 ? (
        <ul className={styles.legend} data-mark="legend" aria-label={t("legend", { month })}>
          {moods.map(({ mood, days }) => (
            <li key={mood}>
              <Stamp kind={mood} size="S" className={styles.legendStamp} />
              {t("legendItem", { mood: tMood(String(mood)), n: days })}
            </li>
          ))}
          {rested > 0 && (
            <li>
              <Stamp kind="rest" size="S" className={styles.legendStamp} />
              {t("legendRest", { n: rested })}
            </li>
          )}
        </ul>
      ) : (
        <div className={styles.legend} data-mark="legend" aria-hidden="true" />
      )}
      <DayDetail cell={shown} notesOn={notesOn} emptyMonth={emptyMonth} />
      {sharing && (
        <MonthShareSheet
          report={report}
          today={today}
          art={<WallCardArt character={LEAD} />}
          month={month}
          title={cardTitle}
          summary={summary}
          onClose={() => setSharing(false)}
        />
      )}
      <Road />
    </article>
  );
}
