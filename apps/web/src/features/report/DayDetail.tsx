"use client";

import type { DayCell, LocalDate } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { LazyDaySheet } from "@/entities/day/LazyDaySheet";
import { useSignLine } from "@/entities/pet/useSignLine";
import { SCREEN_LINK } from "@/shared/lib/screenMotion";
import styles from "./Report.module.css";

/** 맡긴 편지가 없는 달의 후미의 말. 지금 달과 지난 달은 말이 다르고, sendHref가 있으면 카드 아랫줄에 오늘 화면으로 가는 링크를 둔다 */
export type EmptyMonth = { month: string; tone: "now" | "past"; sendHref: string | null };

type RecordedCell = Extract<DayCell, { state: "recorded" }>;

/** 눈썹 라벨에 쓰는 짧은 날짜(11.25) */
const shortDate = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`;

/**
 * 달력에서 고른 날. 기록한 날이면 "NOTE 11.25"와 그날 쪽지, 그날 시트를 여는 그날 기록 보기를, 쉬는 날이면 후미의 짧은 말만 보인다.
 * 쪽지를 껐으면 쪽지 대신 그날 기분을 보인다. emptyMonth를 받으면(맡긴 편지가 없는 달에 고른 날이 없을 때) 같은 틀에 후미의 빈 달 말을 보인다.
 * 고를 때마다 읽기 도구가 바뀐 내용을 읽는다.
 */
export function DayDetail({ cell, notesOn, emptyMonth = null }: { cell: DayCell | null; notesOn: boolean; emptyMonth?: EmptyMonth | null }) {
  // 그날 시트를 연 날. 시트는 읽기 도구가 두 번 읽지 않도록 바뀐 내용을 알리는 칸 밖에 그린다
  const [sheetDay, setSheetDay] = useState<LocalDate | null>(null);
  return (
    <>
      <div className={styles.dayBox} aria-live="polite">
        {emptyMonth ? <EmptyMonthNote {...emptyMonth} /> : <DayBody cell={cell} notesOn={notesOn} onOpenDay={setSheetDay} />}
      </div>
      {sheetDay && <LazyDaySheet initialDate={sheetDay} onClose={() => setSheetDay(null)} />}
    </>
  );
}

function DayBody({ cell, notesOn, onOpenDay }: { cell: DayCell | null; notesOn: boolean; onOpenDay: (date: LocalDate) => void }) {
  switch (cell?.state) {
    case "recorded":
      return <RecordedDay cell={cell} notesOn={notesOn} onOpenDay={onOpenDay} />;
    case "rested":
      return <RestedDay date={cell.date} />;
    default:
      return null;
  }
}

function RecordedDay({ cell, notesOn, onOpenDay }: { cell: RecordedCell; notesOn: boolean; onOpenDay: (date: LocalDate) => void }) {
  const t = useTranslations();
  const signLine = useSignLine();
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
      {/* 그날 기록 보기와 서명을 한 줄에 둔다 */}
      <div className={styles.dayFoot}>
        <button type="button" className={styles.dayLink} aria-haspopup="dialog" onClick={() => onOpenDay(cell.date)}>
          {t("report.openDay")}
        </button>
        {showNote && <p className={styles.daySign}>{signLine}</p>}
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

function EmptyMonthNote({ month, tone, sendHref }: EmptyMonth) {
  const t = useTranslations("report");
  const signLine = useSignLine();
  return (
    <>
      <p className={styles.dayEyebrow}>{t("emptyEyebrow", { month })}</p>
      <p className={styles.dayText}>{t(tone === "now" ? "emptyNow" : "emptyPast", { month })}</p>
      <div className={styles.dayFoot}>
        {sendHref && (
          <Link href={sendHref} className={styles.dayLink} transitionTypes={SCREEN_LINK.tab} data-press>
            {t("sendToday")}
          </Link>
        )}
        <p className={styles.daySign}>{signLine}</p>
      </div>
    </>
  );
}
