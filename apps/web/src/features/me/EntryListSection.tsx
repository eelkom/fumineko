"use client";

import { localDateToDate } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import { todayOnDatePath } from "@/shared/appPaths";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { SampleReplayLink } from "./SampleReplayLink";
import { entriesNewestFirst } from "./selectors";
import styles from "./Me.module.css";

/** 기록 목록: 최근 것부터. 누르면 오늘 화면에서 그날 마디를 고른다 */
export function EntryListSection() {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const all = useAppStore((s) => s.entries);
  const entries = useMemo(() => entriesNewestFirst(all), [all]);
  return (
    <section className={styles.section} aria-labelledby="me-entries">
      <h2 id="me-entries" className={styles.heading}>
        {t("me.entries")}
      </h2>
      {entries.length === 0 ? (
        <p className={styles.muted}>{t("me.entriesEmpty")}</p>
      ) : (
        <ol className={styles.entries}>
          {entries.map((e) => (
            <li key={e.id} className={styles.entry}>
              <Link href={todayOnDatePath(locale, e.localDate)} className={styles.entryLink}>
                <i className={styles.dot} style={{ background: linkColor(e.mood) }} aria-hidden="true" />
                <span className={styles.entryText}>
                  <span className={styles.entryTitle}>
                    <b>{format.dateTime(localDateToDate(e.localDate), { month: "long", day: "numeric", weekday: "short" })}</b>
                    <span>{t(`mood.${e.mood}`)}</span>
                  </span>
                  <span className={styles.muted}>{e.note ?? t("today.noNote")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <SampleReplayLink />
    </section>
  );
}
