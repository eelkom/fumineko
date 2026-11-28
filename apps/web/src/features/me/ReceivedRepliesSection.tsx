"use client";

import { keptReplies, localDateToDate, yearLettersEnabled } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/**
 * 받은 답장: 간직한 답장을 최근 날부터 모두 옆으로 넘기는 쪽지 카드로 보인다. 언제나 무료로 다시 읽고, 개수를 자르지 않는다.
 * 개인 기록 본문은 싣지 않고 후미의 답장만 보인다. 답장은 오늘 화면과 같은 규칙으로 기록에서 다시 고른다
 */
export function ReceivedRepliesSection() {
  const t = useTranslations();
  const format = useFormatter();
  const name = useCharacterName();
  const entries = useAppStore((s) => s.entries);
  const promise = useAppStore((s) => yearLettersEnabled(s.profiles));
  const replies = useMemo(() => keptReplies(entries, { promise }), [entries, promise]);
  return (
    <section className={styles.section} aria-labelledby="me-replies">
      <h2 id="me-replies" className={styles.heading}>
        {t("me.replies")}
        {replies.length > 0 && <span className={styles.headingNote}>{t("me.repliesCount", { n: replies.length })}</span>}
      </h2>
      {replies.length === 0 ? (
        <p className={styles.muted}>{t("me.repliesEmpty", { name })}</p>
      ) : (
        <ol className={styles.replies}>
          {replies.map((r) => (
            <li key={r.date} className={styles.reply}>
              <time dateTime={r.date}>{format.dateTime(localDateToDate(r.date), { year: "numeric", month: "long", day: "numeric" })}</time>
              <p>{t(`note.items.${r.noteId}`)}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
