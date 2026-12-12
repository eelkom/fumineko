"use client";

import { latestEntryByDate, localDateToDate, type LocalDate } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { Stamp } from "@/entities/stamp/Stamp";
import { LazyDaySheet } from "@/entities/day/LazyDaySheet";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import { repliesOnScreen } from "./recordSelectors";
import styles from "./Records.module.css";

/**
 * 받은 답장 목록. 돌아보기 맨 아래 받은 답장 줄로 여는 화면이고, 간직한 답장을 최근 날부터 모두 카드로 보인다.
 * 언제나 무료로 다시 읽고 개수를 자르지 않는다. 개인 기록 본문은 싣지 않고 후미의 답장만 보인다.
 * 답장을 누르면 그 자리에서 그날 시트가 열린다.
 */
export function RepliesScreen() {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const name = useCharacterName();
  const entries = useAppStore((s) => s.entries);
  // 누른 날의 그날 시트. 닫혀 있으면 null
  const [selectedDay, setSelectedDay] = useState<LocalDate | null>(null);
  const replies = useMemo(() => repliesOnScreen(entries), [entries]);
  // 카드 왼쪽 우표는 그날 기분이다
  const byDate = useMemo(() => latestEntryByDate(entries), [entries]);
  return (
    <>
      <BackHead title={t("me.replies")} backHref={appPath(locale, "/app/report")} backLabel={t("app.back")} aside={replies.length > 0 ? t("me.repliesCount", { n: replies.length }) : undefined} />
      <div className={styles.page}>
        {replies.length === 0 ? (
          <p className={styles.empty}>{t("me.repliesEmpty", { name })}</p>
        ) : (
          <ol className={styles.replies}>
            {replies.map((r) => {
              const mood = byDate.get(r.date)?.mood;
              return (
                <li key={r.date}>
                  <button type="button" className={styles.reply} aria-haspopup="dialog" onClick={() => setSelectedDay(r.date)}>
                    {mood !== undefined && <Stamp kind={mood} size="M" className={styles.replyStamp} />}
                    <span className={styles.replyText}>
                      <time dateTime={r.date}>{format.dateTime(localDateToDate(r.date), { month: "long", day: "numeric", weekday: "long" })}</time>
                      <span className={styles.replyNote}>{t(`note.items.${r.noteId}`)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {selectedDay && <LazyDaySheet initialDate={selectedDay} onClose={() => setSelectedDay(null)} />}
    </>
  );
}
