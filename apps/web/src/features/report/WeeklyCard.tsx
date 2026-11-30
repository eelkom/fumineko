"use client";

import { arrivalDate, lengthCm, localDateToDate, notesEnabled, yearLettersEnabled, weeklyReport, type DayCell, type WeeklyReport } from "@fumineko/domain";
import { useRestedOn } from "@/shared/useRestToday";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { Pet } from "@/features/pet/Pet";
import { latestMoodColor, petLinks } from "@/features/pet/links";
import { SkyAlley } from "@/features/pet/Alley";
import { LEAD } from "@/features/pet/useCharacter";
import { formatLength } from "@/shared/formatLength";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayStamp } from "./DayStamp";
import { useDayLabel } from "./useDayLabel";
import { withSampleDays } from "@/shared/sampleDays";
import styles from "./Report.module.css";
import { Chevron } from "./Chevron";
import { useSignLine } from "@/features/pet/useSignLine";

/** 눈썹 라벨에 쓰는 짧은 날짜(11.25) */
const shortDate = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`;

/**
 * 돌아보기 주간. 이번 주 일요일부터 오늘까지(지난주는 일곱 날)의 우표 줄, 가장 최근 쪽지, 이번 주 마디만 담은 작은 무대,
 * 숫자 둘(기록한 날, 지금 허리). 한 주 내내 쉬었으면 0 대신 푹 쉬었다는 말을 쓴다. 지난주는 화살표로 본다.
 */
export function WeeklyCard() {
  const t = useTranslations("report");
  const format = useFormatter();
  const locale = useLocale();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const today = useAppStore((s) => s.today);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const yearLetters = useAppStore((s) => yearLettersEnabled(s.profiles));
  const [offset, setOffset] = useState(0);
  // 오늘 "오늘은 쉬기"를 눌렀으면 오늘 칸도 쉬는 날이다
  const restedOn = useRestedOn();
  const report = useMemo(() => weeklyReport({ entries, segments, timers, yearLetters, ...(restedOn ? { restedOn } : {}) }, today, offset), [entries, segments, timers, yearLetters, restedOn, today, offset]);
  const cm = useMemo(() => lengthCm(segments), [segments]);
  // 칸 모양에만 일주일 예시를 겹친다. 기록 일수와 문구는 실기록(report.days)으로 정한다
  const stampDays = useMemo(() => withSampleDays(report.days, entries), [report.days, entries]);
  const titleId = useId();
  const day = (d: string, withMonth: boolean) => format.dateTime(localDateToDate(d), withMonth ? { month: "long", day: "numeric" } : { day: "numeric" });
  const sameMonth = report.start.slice(0, 7) === report.end.slice(0, 7);
  const isThisWeek = offset === 0;
  const title = isThisWeek ? t("weekNow", { start: day(report.start, true) }) : t("weekPast", { start: day(report.start, true), end: day(report.end, !sameMonth) });
  // 이번 주에서는 다음 주로 가지 않는다
  const canGoNext = !isThisWeek;
  // 한 주 내내 쉬었다: 기록은 없고 쉬는 날이 있다. 쉬는 날도 없는 주(일요일 아침, 막 온 주)는 첫 편지를 기다린다
  const restedAll = report.recordedDays === 0 && report.days.some((d) => d.state === "rested");
  const waiting = report.recordedDays === 0 && !restedAll;
  // 숫자 대신 말 한 줄을 보이는 주: 한 주 내내 쉬었거나, 아직 기록할 날이 오지 않았다
  const quiet = restedAll || waiting;
  let recordedLine = t("recordedDaysValue", { n: report.recordedDays });
  if (restedAll) recordedLine = t("weekRested");
  else if (waiting) recordedLine = t("weekWaiting");
  // 후미가 온 주보다 앞으로는 넘기지 않는다
  const arrived = useMemo(() => arrivalDate({ entries, segments }, today), [entries, segments, today]);
  const canGoPrev = arrived < report.start;

  return (
    <article className={styles.week} aria-labelledby={titleId}>
      <div className={styles.monthHead}>
        <span className={styles.eyebrow}>{t("weekEyebrow", { start: shortDate(report.start), end: shortDate(report.end) })}</span>
        <span className={styles.arrows}>
          {canGoPrev && (
            <button type="button" className={styles.arrow} aria-label={t("prevWeek")} onClick={() => setOffset(offset - 1)}>
              <Chevron to="prev" />
            </button>
          )}
          {/* 이번 주에서는 다음 주로 가지 않는다. 자리를 지키도록 흐리게 남긴다 */}
          <button type="button" className={styles.arrow} aria-label={t("nextWeek")} disabled={!canGoNext} onClick={() => setOffset(offset + 1)}>
            <Chevron to="next" />
          </button>
        </span>
      </div>
      <h2 id={titleId} className={styles.weekTitle}>
        {title}
      </h2>
      {notesOn && <LatestNote note={report.latestNote} restedAll={restedAll} />}
      <WeekStage segmentIds={report.segmentIds} />
      <Stamps days={stampDays} today={today} />
      <dl className={styles.facts}>
        <div>
          {/* 한 주 내내 쉬었으면 숫자 대신 말 한 줄. 이름은 화면 읽기에만 남긴다 */}
          <dt className={quiet ? styles.srOnly : undefined}>{t("recordedDays")}</dt>
          <dd className={quiet ? styles.restedValue : undefined}>{recordedLine}</dd>
        </div>
        <div>
          <dt>{t("bodyNow")}</dt>
          <dd>{formatLength(cm, locale)}</dd>
        </div>
      </dl>
    </article>
  );
}

/** 가장 최근 쪽지. 한 주 내내 쉬었으면 후미의 말로 채우고, 쪽지가 없는 날(쪽지를 끈 사람)뿐이면 그리지 않는다 */
function LatestNote({ note, restedAll }: { note: WeeklyReport["latestNote"]; restedAll: boolean }) {
  const t = useTranslations();
  const signLine = useSignLine();
  if (!note && !restedAll) return null;
  return (
    <figure className={styles.latest}>
      <figcaption className={styles.dayEyebrow}>{note ? t("report.latestEyebrow", { date: shortDate(note.date) }) : t("report.latestEyebrowEmpty")}</figcaption>
      <blockquote className={styles.dayText}>{note ? t(`note.items.${note.noteId}`) : t("report.weekRestedNote")}</blockquote>
      <p className={styles.daySign}>{signLine}</p>
    </figure>
  );
}

/** 이번 주 마디만 담은 작은 무대. 그림이라 누를 수 없고 화면 읽기에서 숨긴다 */
function WeekStage({ segmentIds }: { segmentIds: readonly string[] }) {
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const character = LEAD;
  const links = useMemo(() => {
    const inWeek = new Set(segmentIds);
    return petLinks(segments, entries).filter((l) => inWeek.has(l.id));
  }, [segments, entries, segmentIds]);
  const moodColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  return (
    <div className={styles.mini} aria-hidden="true">
      {/* 뒤에 오늘 화면과 같은 골목(우체통 없음). 골목 땅을 이 무대의 땅에 맞춘다 */}
      <div className={styles.weekAlley}>
        <SkyAlley />
      </div>
      <Pet links={links} character={character} moodColor={moodColor} />
    </div>
  );
}

/** 오늘에서 끝나는 우표 줄. 날마다 요일, 우표, 이름 */
function Stamps({ days, today }: { days: readonly DayCell[]; today: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const dayLabel = useDayLabel();
  // 우표 아래 이름: 기록한 날은 기분, 쉬는 날, 오늘. 만나기 전 날은 이름이 없다
  const stampCaption = (cell: DayCell): string => {
    switch (cell.state) {
      case "recorded":
        return t(`mood.${cell.mood}`);
      case "rested":
        return t("report.state.rested");
      case "today":
        return t("report.stampToday");
      default:
        return "";
    }
  };
  return (
    <ol className={styles.stamps} aria-label={t("report.stamps")}>
      {days.map((cell) => (
        <li key={cell.date} className={styles.stampDay} aria-current={cell.date === today ? "date" : undefined}>
          <span className={styles.weekday} aria-hidden="true">
            {format.dateTime(localDateToDate(cell.date), { weekday: "short" })}
          </span>
          <span className={styles.stampSlot} role="img" aria-label={dayLabel(cell)}>
            <DayStamp cell={cell} wide />
          </span>
          <span className={styles.stampName} aria-hidden="true">
            {stampCaption(cell)}
          </span>
        </li>
      ))}
    </ol>
  );
}
