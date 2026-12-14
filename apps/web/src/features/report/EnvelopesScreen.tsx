"use client";

import { localDateToDate, type LocalDate } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Stamp } from "@/entities/stamp/Stamp";
import { LazyDaySheet } from "@/entities/day/LazyDaySheet";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import { entriesNewestFirst, groupByMonth } from "./recordSelectors";
import styles from "./Records.module.css";

/**
 * 보낸 봉투 목록. 돌아보기 맨 아래 보낸 봉투 줄로 여는 화면이고, 보낸 봉투를 최근 것부터 달마다 묶어 보인다.
 * 줄은 그날 기분 우표, 날짜와 요일, 한 줄(없으면 우표만 붙여 보냈다는 말)이고, 누르면 오늘 화면에서 그날 마디를 고른다.
 */
export function EnvelopesScreen() {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const all = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  // 누른 날의 그날 시트. 닫혀 있으면 null
  const [selectedDay, setSelectedDay] = useState<LocalDate | null>(null);
  const entries = useMemo(() => entriesNewestFirst(all), [all]);
  const months = useMemo(() => groupByMonth(entries), [entries]);
  // 올해가 아닌 달은 연도를 붙인다
  const monthLabel = (month: string) => {
    const isThisYear = month.slice(0, 4) === today.slice(0, 4);
    return format.dateTime(localDateToDate(`${month}-01`), isThisYear ? { month: "long" } : { year: "numeric", month: "long" });
  };
  return (
    <>
      <BackHead title={t("me.entries")} backHref={appPath(locale, "/app/report")} backLabel={t("app.back")} aside={entries.length > 0 ? t("me.entriesCount", { n: entries.length }) : undefined} />
      <div className={styles.page}>
        {entries.length === 0 ? (
          <p className={styles.empty}>{t("me.entriesEmpty")}</p>
        ) : (
          months.map(({ month, items }) => (
            <section key={month} aria-labelledby={`envelopes-${month}`}>
              <h2 id={`envelopes-${month}`} className={styles.month}>
                {monthLabel(month)}
              </h2>
              <ol className={styles.envelopes}>
                {items.map((e) => {
                  const date = localDateToDate(e.localDate);
                  const noteClass = e.note ? styles.envelopeNote : `${styles.envelopeNote} ${styles.noNote}`;
                  return (
                    <li key={e.id}>
                      <button type="button" className={styles.envelope} aria-haspopup="dialog" onClick={() => setSelectedDay(e.localDate)}>
                        <Stamp kind={e.mood} size="M" className={styles.envelopeStamp} />
                        <span className={styles.envelopeDay}>{t("me.entryDay", { day: date.getDate(), weekday: format.dateTime(date, { weekday: "short" }) })}</span>
                        <span className={styles.srOnly}>{t(`mood.${e.mood}`)}</span>
                        <span className={noteClass}>{e.note ?? t("today.noNote")}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))
        )}
      </div>
      {selectedDay && <LazyDaySheet initialDate={selectedDay} onClose={() => setSelectedDay(null)} />}
    </>
  );
}
