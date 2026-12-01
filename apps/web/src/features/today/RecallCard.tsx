"use client";

import type { LocalDate, pickRecall } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { Stamp } from "@/entities/stamp/Stamp";
import styles from "./RecallCard.module.css";

/**
 * 지난 오늘의 한 줄. 1년 전, 한 달 전, 일주일 전 순서로 한 줄을 남긴 날을 하나 보여 준다(규칙은 도메인 pickRecall).
 * 누르면 그날 시트가 열린다. 무엇을 보일지는 부모(TodayScreen)가 정해 넘긴다.
 */
export function RecallCard({ recall, onOpenDay }: { recall: NonNullable<ReturnType<typeof pickRecall>>; onOpenDay: (date: LocalDate) => void }) {
  const t = useTranslations();
  const { kind, date, entry } = recall;
  return (
    <button type="button" className={styles.recall} aria-haspopup="dialog" onClick={() => onOpenDay(date)}>
      <Stamp kind={entry.mood} size="M" className={styles.stamp} />
      <span className={styles.body}>
        <span className={styles.when}>
          {t.rich("recall.label", {
            when: t(`recall.${kind}`),
            mood: t(`mood.${entry.mood}`),
            aside: (chunks) => <span className={styles.moodName}>{chunks}</span>,
          })}
        </span>
        <span className={styles.note}>{entry.note}</span>
      </span>
      <span className={styles.open}>
        {t("recall.open")}
      </span>
    </button>
  );
}
