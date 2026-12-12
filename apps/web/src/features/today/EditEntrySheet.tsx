"use client";

import { localDateToDate, type Entry, type Mood } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { Sheet } from "@/shared/ui/Sheet";
import { EntryFields } from "./EntryFields";
import { useEntrySubmit } from "./useEntrySubmit";
import styles from "./EntryPanel.module.css";

/**
 * 오늘 봉투 고치기 시트. 제목 아래 그날 날짜, 기분 우표와 한 줄, 아래 고정 "고친 기록 저장".
 * 고치기를 시작할 때의 기록을 받아 그 기록이 사라져도 시트와 입력이 남는다.
 * 저장할 때 기록을 찾지 못하면(다른 탭이 지움) 저장하지 못한 것처럼 입력을 두고 알린다.
 */
export default function EditEntrySheet({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const formId = useId();
  const editEntry = useAppStore((s) => s.editEntry);
  const [mood, setMood] = useState<Mood>(entry.mood);
  const [note, setNote] = useState(entry.note ?? "");
  // 1년 배달 선택은 묻지 않고 기록에 있던 선택을 그대로 넘긴다(힘들어가 아니게 고치면 도메인이 남기지 않는다)
  const { pending, failed, submit } = useEntrySubmit(() => editEntry(entry.id, { mood, note, yearLetter: entry.yearLetter === true }), onDone, ["not_found"]);
  const day = format.dateTime(localDateToDate(entry.localDate), { month: "long", day: "numeric" });

  const save = (
    <button type="submit" form={formId} className={styles.primary} disabled={pending}>
      {pending ? t("today.saving") : t("today.save")}
    </button>
  );
  return (
    <Sheet title={t("today.editTitle")} subtitle={day} closeLabel={t("app.close")} onClose={onDone} footer={save}>
      <form id={formId} className={styles.editForm} onSubmit={submit}>
        <EntryFields title={t("today.editTitle")} titleHidden coach={false} mood={mood} onMood={setMood} note={note} onNote={setNote} savedNote={entry.note ?? ""} />
        {failed && (
          <p className={styles.error} role="alert">
            {t("today.saveFailed")}
          </p>
        )}
      </form>
    </Sheet>
  );
}
