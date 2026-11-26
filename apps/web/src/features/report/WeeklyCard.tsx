"use client";

import { localDateToDate, notesEnabled, weeklyReport, MOODS, type WeeklyReport } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { Pet } from "@/features/pet/Pet";
import { latestMoodColor, petLinks } from "@/features/pet/links";
import { useCharacter } from "@/features/pet/useCharacter";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { formatLength } from "@/shared/formatLength";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { DayMark } from "./DayMark";
import { useDayLabel } from "./useDayLabel";
import styles from "./Report.module.css";

/** 작은 후미에 놓을 최근 마디 수 */
const MINI_LINKS = 7;

/**
 * 이번 주 카드. 가장 최근 쪽지, 작은 후미, 요일별 기분 흐름, 이번 주 숫자를 세로 한 장으로 본다.
 * 숫자는 도메인이 예시를 빼고 날 단위로 센다. 기록하지 않은 지난 날은 쉬었던 날이고, 0은 경고 없이 그대로 보인다.
 */
export function WeeklyCard() {
  const t = useTranslations("report");
  const tMeta = useTranslations("meta");
  const format = useFormatter();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const today = useAppStore((s) => s.today);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const report = useMemo(() => weeklyReport({ entries, segments, timers }, today), [entries, segments, timers, today]);
  const titleId = useId();
  const short = (d: string) => format.dateTime(localDateToDate(d), { month: "numeric", day: "numeric" });

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <p className={styles.eyebrow}>
        <span>{t("weekly")}</span>
        <span>{t("range", { start: short(report.start), end: short(report.end) })}</span>
      </p>
      <h2 id={titleId} className={styles.title}>
        {t("weekTitle")}
      </h2>
      <WeeklyNote note={notesOn ? report.latestNote : null} />
      <MiniFumi />
      <WeeklyMoodFlow days={report.days} moodCounts={report.moodCounts} today={today} />
      <WeeklyFacts report={report} notesOn={notesOn} />
      <p className={styles.wordmark} aria-hidden="true">
        {tMeta("wordmark")}
      </p>
    </article>
  );
}

/** 이번 주 가장 최근 쪽지. 없으면(기록이 없거나 쪽지를 끔) 후미의 한 줄로 채운다 */
function WeeklyNote({ note }: { note: WeeklyReport["latestNote"] }) {
  const t = useTranslations();
  const format = useFormatter();
  const name = useCharacterName();
  if (!note) {
    return (
      <figure className={styles.note}>
        <blockquote className={styles.noteText}>{t("report.noNote")}</blockquote>
      </figure>
    );
  }
  const date = format.dateTime(localDateToDate(note.date), { month: "long", day: "numeric" });
  return (
    <figure className={styles.note}>
      <figcaption className={styles.noteLabel}>{t("report.latestNote")}</figcaption>
      <blockquote className={styles.noteText}>{t(`note.items.${note.noteId}`)}</blockquote>
      <p className={styles.noteSign}>{t("note.sign", { name, date })}</p>
    </figure>
  );
}

/** 작은 후미. 그림이라 오늘 화면과 같은 마디 목록(예시 포함)의 최근 마디만 놓고, 누를 수 없다 */
function MiniFumi() {
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries).slice(-MINI_LINKS), [segments, entries]);
  const moodColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  const character = useCharacter();
  return (
    <div className={styles.mini} aria-hidden="true">
      <Pet links={links} character={character} moodColor={moodColor} />
    </div>
  );
}

/** 요일 일곱 칸의 기분 흐름과 기분별 개수 */
function WeeklyMoodFlow({ days, moodCounts, today }: Pick<WeeklyReport, "days" | "moodCounts"> & { today: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const dayLabel = useDayLabel();
  const flowId = useId();
  return (
    <section className={styles.flow} aria-labelledby={flowId}>
      <h3 id={flowId} className={styles.subhead}>
        {t("report.moodFlow")}
      </h3>
      <ol className={styles.days}>
        {days.map((cell) => (
          <li key={cell.date} className={styles.day} aria-current={cell.date === today ? "date" : undefined}>
            <span className={styles.weekday} aria-hidden="true">
              {format.dateTime(localDateToDate(cell.date), { weekday: "narrow" })}
            </span>
            <DayMark cell={cell} />
            <span className={styles.srOnly}>{dayLabel(cell)}</span>
          </li>
        ))}
      </ol>
      <ul className={styles.legend}>
        {MOODS.map((m, i) => (
          <li key={m}>
            <i style={{ background: linkColor(m) }} aria-hidden="true" />
            {t("report.moodCount", { mood: t(`mood.${m}`), count: moodCounts[i] ?? 0 })}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 이번 주 숫자. 쪽지를 끄면 받은 쪽지 칸이 빠진다 */
function WeeklyFacts({ report, notesOn }: { report: WeeklyReport; notesOn: boolean }) {
  const t = useTranslations("report");
  const locale = useLocale();
  const grown = formatLength(report.grownCm, locale);
  return (
    <dl className={styles.facts} aria-label={t("facts")}>
      <div>
        <dt>{t("recordedDays")}</dt>
        <dd>{t("recordedDaysValue", { n: report.recordedDays })}</dd>
      </div>
      {notesOn ? (
        <div>
          <dt>{t("notes")}</dt>
          <dd>{t("notesValue", { n: report.noteCount })}</dd>
        </div>
      ) : null}
      <div>
        <dt>{t("longest")}</dt>
        <dd>{t("longestValue", { n: report.longestStreakInWeek })}</dd>
      </div>
      <div>
        <dt>{t("grown")}</dt>
        <dd>{t("grownValue", { length: grown })}</dd>
      </div>
    </dl>
  );
}
