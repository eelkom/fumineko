"use client";

import type { DayCell, LocalDate } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { todayOnDatePath } from "@/shared/appPaths";
import styles from "./Report.module.css";
import { endsWithConsonant } from "@/shared/koParticle";

type RecordedCell = Extract<DayCell, { state: "recorded" }>;

/** 눈썹 라벨에 쓰는 짧은 날짜(11.25) */
const shortDate = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`;

/**
 * 달력에서 고른 날. 기록한 날이면 "NOTE 11.25"와 그날 쪽지, 그날 기록으로 가는 링크를, 쉬는 날이면 후미의 짧은 말만 보인다.
 * 쪽지를 껐으면 쪽지 대신 그날 기분을 보인다. 고를 때마다 읽기 도구가 바뀐 내용을 읽는다.
 */
export function DayDetail({ cell, notesOn }: { cell: DayCell | null; notesOn: boolean }) {
  return (
    <div className={styles.dayBox} aria-live="polite">
      <DayBody cell={cell} notesOn={notesOn} />
    </div>
  );
}

function DayBody({ cell, notesOn }: { cell: DayCell | null; notesOn: boolean }) {
  switch (cell?.state) {
    case "recorded":
      return <RecordedDay cell={cell} notesOn={notesOn} />;
    case "rested":
      return <RestedDay date={cell.date} />;
    default:
      return null;
  }
}

function RecordedDay({ cell, notesOn }: { cell: RecordedCell; notesOn: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const name = useCharacterName();
  const showNote = notesOn && cell.noteId !== undefined;
  return (
    <>
      <p className={styles.dayEyebrow}>{t("report.noteEyebrow", { date: shortDate(cell.date) })}</p>
      {showNote ? (
        <figure className={styles.dayNote}>
          <figcaption className={styles.srOnly}>{t("report.dayNote")}</figcaption>
          <blockquote className={styles.dayText}>{t(`note.items.${cell.noteId}`)}</blockquote>
        </figure>
      ) : (
        <p className={styles.dayText}>{t(`mood.${cell.mood}`)}</p>
      )}
      {/* 그날 기록 링크와 서명을 한 줄에 둔다 */}
      <div className={styles.dayFoot}>
        <Link className={styles.dayLink} href={todayOnDatePath(locale, cell.date)}>
          {t("report.openDay")}
        </Link>
        {showNote && <p className={styles.daySign}>{t("report.sign", { name, final: endsWithConsonant(name) ? "consonant" : "other" })}</p>}
      </div>
    </>
  );
}

function RestedDay({ date }: { date: LocalDate }) {
  const t = useTranslations("report");
  return (
    <>
      <p className={styles.dayEyebrow}>{shortDate(date)}</p>
      <p className={styles.dayText}>{t("restedLine")}</p>
    </>
  );
}
