"use client";

import { isActive, type Entry, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { EditEntryForm } from "./EditEntryForm";
import { NewEntryForm } from "./NewEntryForm";
import { entryOn } from "./selectors";
import styles from "./EntryPanel.module.css";

/**
 * 오늘 기록. 오늘 기록이 없으면 새 기록 폼, 있으면 완료 카드, 고치는 중이면 고치기 폼.
 * 고른 기분과 한 줄은 각 폼의 지역 상태이고, 제출할 때만 스토어 액션을 부른다(ADR 0006).
 */
export function EntryPanel({ onMood }: { onMood?: (mood: Mood) => void } = {}) {
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const todays = useMemo(() => entryOn(entries, today), [entries, today]);
  // 기록이 하나도 없으면 처음 온 사람이다. 따로 저장하지 않고 기록에서 파생한다
  const firstTime = useMemo(() => !entries.some((e) => isActive(e) && !e.isSample), [entries]);
  // 고치기를 시작한 기록을 들고 있는다. 그 사이 오늘 기록이 사라지거나 날짜가 바뀌어도 고치던 폼과 입력은 남는다
  const [editing, setEditing] = useState<Entry | null>(null);

  if (editing) return <EditEntryForm entry={editing} onDone={() => setEditing(null)} />;
  if (todays) return <DoneCard entry={todays} onEdit={() => setEditing(todays)} />;
  return <NewEntryForm coach={firstTime} {...(onMood ? { onMood } : {})} />;
}

function DoneCard({ entry, onEdit }: { entry: Entry; onEdit: () => void }) {
  const t = useTranslations();
  const titleId = useId();
  return (
    <section className={styles.done} aria-labelledby={titleId}>
      <h2 id={titleId}>
        {t.rich("today.doneTitle", { mood: t(`mood.${entry.mood}`), aside: (chunks) => <span className={styles.moodName}>{chunks}</span> })}
      </h2>
      <div className={styles.doneRow}>
        <i className={styles.doneMood} style={{ background: linkColor(entry.mood) }} aria-hidden="true" />
        <p>{entry.note ?? t("today.noNote")}</p>
        <button type="button" className={styles.textButton} onClick={onEdit}>
          {t("today.edit")}
        </button>
      </div>
    </section>
  );
}
