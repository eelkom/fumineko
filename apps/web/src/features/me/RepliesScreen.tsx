"use client";

import { keptReplies, latestEntryByDate, localDateToDate } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { Stamp } from "@/entities/stamp/Stamp";
import { appPath, todayOnDatePath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Records.module.css";

/**
 * 받은 답장 목록. 후미 탭 내 기록의 받은 답장 줄로 여는 화면이고, 간직한 답장을 최근 날부터 모두 카드로 보인다.
 * 언제나 무료로 다시 읽고 개수를 자르지 않는다. 개인 기록 본문은 싣지 않고 후미의 답장만 보인다.
 * 답장을 누르면 오늘 화면에서 그날 마디를 고른다.
 */
export function RepliesScreen() {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const name = useCharacterName();
  const entries = useAppStore((s) => s.entries);
  // 1년 배달이 화면에 없으므로 오늘 화면처럼 첫날 쪽지도 약속이 아닌 쪽지로 고른다
  const replies = useMemo(() => keptReplies(entries, { promise: false }), [entries]);
  // 카드 왼쪽 우표는 그날 기분이다
  const byDate = useMemo(() => latestEntryByDate(entries), [entries]);
  return (
    <>
      <BackHead title={t("me.replies")} backHref={appPath(locale, "/app/me")} backLabel={t("settings.back")} aside={replies.length > 0 ? t("me.repliesCount", { n: replies.length }) : undefined} />
      <div className={styles.page}>
        {replies.length === 0 ? (
          <p className={styles.empty}>{t("me.repliesEmpty", { name })}</p>
        ) : (
          <ol className={styles.replies}>
            {replies.map((r) => {
              const mood = byDate.get(r.date)?.mood;
              return (
                <li key={r.date}>
                  <Link href={todayOnDatePath(locale, r.date)} className={styles.reply}>
                    {mood !== undefined && <Stamp kind={mood} size="M" className={styles.replyStamp} />}
                    <span className={styles.replyText}>
                      <time dateTime={r.date}>{format.dateTime(localDateToDate(r.date), { month: "long", day: "numeric", weekday: "long" })}</time>
                      <p>{t(`note.items.${r.noteId}`)}</p>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
