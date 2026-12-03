"use client";

import { addDays, daysBetween, isActive, localDateToDate, noteFor, notesEnabled, recallDates, sampleDayIndex, SAMPLE_WEEK, type Entry, type LocalDate } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSignLine } from "@/entities/pet/useSignLine";
import { Stamp } from "@/entities/stamp/Stamp";
import type { Turn } from "@/shared/lib/turn";
import { Sheet } from "@/shared/ui/Sheet";
import turnStyles from "@/shared/ui/Turn.module.css";
import { useAppStore } from "@/store/AppStoreProvider";
import { useIsRestingToday } from "@/store/useRestToday";
import styles from "./DaySheet.module.css";

/** 그날 가장 늦게 만든 기록(지운 것 제외, 예시 포함). 화면에만 쓰는 표시라 예시를 빼는 도메인의 latestEntryByDate와 따로 고른다 */
function entryOn(entries: readonly Entry[], date: LocalDate): Entry | undefined {
  let found: Entry | undefined;
  for (const e of entries) if (isActive(e) && e.localDate === date && (!found || e.createdAt >= found.createdAt)) found = e;
  return found;
}

/** 넘길 수 있는 가장 이른 날: 처음 기록한 날(예시 포함). 기록 전 날을 열었으면 그날 */
function firstDay(entries: readonly Entry[], opened: LocalDate): LocalDate {
  let first = opened;
  for (const e of entries) if (isActive(e) && e.localDate < first) first = e.localDate;
  return first;
}

/** 쪽지 눈썹에 쓰는 짧은 날짜(11.5). 돌아보기 고른 날 쪽지와 같은 표기다 */
const shortDate = (date: LocalDate) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`;

/** 그날 한 줄. 예시 날은 예시 문구(있는 날만), 아니면 기록의 한 줄 */
function lineOf(entry: Entry | undefined, sampleDay: number | undefined, sampleNote: (day: number) => string): string | null {
  if (sampleDay === undefined) return entry?.note ?? null;
  return SAMPLE_WEEK[sampleDay]?.note ? sampleNote(sampleDay) : null;
}

/**
 * 그날 시트. 날짜 띠, 회상, 돌아보기 그날 기록 보기, 받은 답장 목록, 보낸 봉투 목록이 같은 시트를 연다.
 * 제목은 그날 날짜, 그 아래 오늘에서 얼마 전인지. 그날 기분 우표와 한 줄, 그날 받은 답장(쪽지를 켰을 때)을 보이고,
 * 아래 고정 전날과 다음 날 버튼으로 하루씩 넘긴다. 첫 기록 날과 오늘에서는 버튼이 자리를 지킨 채 막힌다.
 * 기록하지 않은 지난 날(과 쉬기를 고른 오늘)은 쉼 우표와 후미의 짧은 말, 아직 보내지 않은 오늘은 빈 자리 한 줄이다.
 * 예시 날은 예시 문구와 예시 답장을 보인다. 오늘 답장은 오늘 화면에서 처음 펴므로 보이지 않는다. 지난 날은 고치지 않는다.
 */
export default function DaySheet({ initialDate, onDateChange, onClose }: { initialDate: LocalDate; onDateChange?: (date: LocalDate) => void; onClose: () => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const signLine = useSignLine();
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const sampleOn = useAppStore((s) => s.sample?.on);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const resting = useIsRestingToday();
  const [date, setDate] = useState(initialDate);
  // 마지막으로 넘긴 방향. 그날 내용이 그 방향에서 밀려 들어온다
  const [turn, setTurn] = useState<Turn>(null);
  const first = useMemo(() => firstDay(entries, initialDate), [entries, initialDate]);
  const entry = useMemo(() => entryOn(entries, date), [entries, date]);
  const sampleDay = entry?.isSample && sampleOn !== undefined ? sampleDayIndex(entry, sampleOn) : undefined;
  // 오늘 답장은 오늘 화면의 접힌 쪽지로 처음 펴므로 여기서 미리 보이지 않는다. 쪽지를 껐으면 예시 날에도 답장 칸이 없다
  const showReply = notesOn && entry !== undefined && date !== today;
  const noteId = useMemo(() => (showReply && !entry.isSample ? noteFor(entries, date, { promise: false }) : null), [showReply, entry, entries, date]);

  const day = localDateToDate(date);
  const title = format.dateTime(day, { month: "long", day: "numeric", weekday: "long" });
  const recall = recallDates(today).find((r) => r.date === date);
  // 오늘에서 얼마 전인지. 회상과 같은 날이면 회상의 말(일주일 전 오늘)을, 아니면 오늘, 어제, N일 전
  const ago = recall ? t(`recall.${recall.kind}`) : new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-daysBetween(date, today), "day");
  const line = lineOf(entry, sampleDay, (day) => t(`sample.notes.${day}`));
  let reply: string | null = null;
  if (showReply && sampleDay !== undefined) reply = t(`sample.replies.${sampleDay}`);
  else if (noteId) reply = t(`note.items.${noteId}`);

  const go = (step: 1 | -1) => {
    const next = addDays(date, step);
    if (next < first || next > today) return;
    setTurn(step > 0 ? "next" : "prev");
    setDate(next);
    onDateChange?.(next);
  };
  const atFirst = date <= first;
  const atToday = date >= today;
  const footer = (
    <div className={styles.steps}>
      <button type="button" className={styles.step} aria-disabled={atFirst} onClick={() => go(-1)}>
        <span aria-hidden="true">‹</span> {t("day.prev")}
      </button>
      <button type="button" className={styles.step} aria-disabled={atToday} onClick={() => go(1)}>
        {t("day.next")} <span aria-hidden="true">›</span>
      </button>
    </div>
  );

  return (
    <Sheet title={title} subtitle={ago} closeLabel={t("app.close")} onClose={onClose} footer={footer}>
      <div aria-live="polite">
        <div key={date} className={`${styles.body} ${turnStyles.turn}`} data-turn={turn ?? undefined}>
          {entry ? (
            <div className={styles.record}>
              <Stamp kind={entry.mood} size="L" className={styles.stamp} />
              <p className={styles.recordText}>
                <span className={styles.mood}>{t(`mood.${entry.mood}`)}</span>
                <span>{line ?? t("today.noNote")}</span>
              </p>
            </div>
          ) : date === today && !resting ? (
            // 아직 보내지 않은 오늘은 쉬는 날이 아니라 빈 자리다
            <p className={styles.empty}>{t("day.todayEmpty")}</p>
          ) : (
            <div className={styles.record}>
              <Stamp kind="rest" size="L" className={styles.stamp} />
              <p className={styles.recordText}>{t("report.restedLine")}</p>
            </div>
          )}
          {reply && (
            <figure className={styles.note}>
              <figcaption className={styles.eyebrow}>{t("report.noteEyebrow", { date: shortDate(date) })}</figcaption>
              <blockquote className={styles.noteText}>{reply}</blockquote>
              {noteId && <p className={styles.sign}>{signLine}</p>}
            </figure>
          )}
        </div>
      </div>
    </Sheet>
  );
}
