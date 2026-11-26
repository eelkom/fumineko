"use client";

import { SEGMENT_CM, type Mood } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryFields } from "./EntryFields";
import { formatLength } from "@/shared/formatLength";
import { useEntrySubmit } from "./useEntrySubmit";
import styles from "./EntryPanel.module.css";

/**
 * 오늘의 첫 기록. 다른 탭이 먼저 기록했으면(already_today) 스토어가 그 기록을 합쳐 완료 카드가 보이므로
 * 이 폼은 따로 할 일이 없다.
 */
export function NewEntryForm({ coach }: { coach: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const addEntry = useAppStore((s) => s.addEntry);
  const [mood, setMood] = useState<Mood | null>(null);
  const [note, setNote] = useState("");
  // 다른 탭이 먼저 기록했으면(already_today) 스토어가 그 기록을 합쳐 완료 카드가 보이므로 끝나도 할 일이 없다
  const { pending, failed, submit } = useEntrySubmit(() => {
    // 기분을 고르기 전에는 제출 자체를 막으므로(아래 onSubmit) 여기 오지 않는다
    if (!mood) throw new Error("mood not picked");
    return addEntry({ mood, note });
  }, () => {});

  return (
    <form className={styles.form} onSubmit={(e) => (mood ? submit(e) : e.preventDefault())}>
      <EntryFields title={t("today.formTitle")} coach={coach} mood={mood} onMood={setMood} note={note} onNote={setNote} />
      <button type="submit" className={styles.primary} disabled={!mood || pending}>
        {pending ? t("today.saving") : t("today.grow", { length: formatLength(SEGMENT_CM, locale) })}
      </button>
      {failed && (
        <p className={styles.error} role="alert">
          {t("today.saveFailed")}
        </p>
      )}
    </form>
  );
}
