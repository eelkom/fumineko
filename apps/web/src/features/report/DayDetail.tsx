"use client";

import { localDateToDate, type DayCell } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { todayOnDatePath } from "@/shared/appPaths";
import styles from "./Report.module.css";

type RecordedCell = Extract<DayCell, { state: "recorded" }>;

/**
 * 달력에서 고른 날. 기록한 날이면 그날 기분과 쪽지, 그날 기록으로 가는 링크를, 쉬었던 날이면 다정한 한 줄을 보인다.
 * 고른 날이 없으면 칸을 누르라는 안내만 둔다. 고를 때마다 읽기 도구가 바뀐 내용을 읽는다.
 * cell은 기록한 날이나 쉬었던 날만 온다(달력이 그 칸만 누를 수 있게 한다).
 */
export function DayDetail({ cell, notesOn }: { cell: DayCell | null; notesOn: boolean }) {
  const t = useTranslations("report");
  let body;
  if (cell === null) body = <p className={styles.detailHint}>{t(notesOn ? "pickHint" : "pickHintNoNotes")}</p>;
  else if (cell.state === "recorded") body = <RecordedDay cell={cell} notesOn={notesOn} />;
  else body = <RestedDay cell={cell} />;
  return (
    <div className={styles.detail} aria-live="polite">
      {body}
    </div>
  );
}

function DayHead({ cell, state }: { cell: DayCell; state: string }) {
  const format = useFormatter();
  return (
    <p className={styles.detailHead}>
      <span>{format.dateTime(localDateToDate(cell.date), { month: "long", day: "numeric", weekday: "long" })}</span>
      <span>{state}</span>
    </p>
  );
}

function RecordedDay({ cell, notesOn }: { cell: RecordedCell; notesOn: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const name = useCharacterName();
  const showNote = notesOn && cell.noteId !== undefined;
  return (
    <>
      <DayHead cell={cell} state={t(`mood.${cell.mood}`)} />
      {showNote ? (
        <figure className={styles.detailNote}>
          <figcaption className={styles.srOnly}>{t("report.dayNote")}</figcaption>
          <blockquote className={styles.detailText}>{t(`note.items.${cell.noteId}`)}</blockquote>
          <p className={styles.noteSign}>{name}</p>
        </figure>
      ) : null}
      <Link className={styles.detailLink} href={todayOnDatePath(locale, cell.date)}>
        {t("report.openDay")}
      </Link>
    </>
  );
}

function RestedDay({ cell }: { cell: DayCell }) {
  const t = useTranslations("report");
  return (
    <>
      <DayHead cell={cell} state={t("restedTitle")} />
      <p className={styles.detailText}>{t("restedLine")}</p>
    </>
  );
}
