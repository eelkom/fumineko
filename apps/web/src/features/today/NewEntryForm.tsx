"use client";

import type { Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryFields } from "./EntryFields";
import { useEntrySubmit } from "./useEntrySubmit";
import { YearLetterToggle } from "./YearLetterToggle";
import styles from "./EntryPanel.module.css";

/**
 * 오늘의 첫 기록. 기분을 고르면 질문과 한 줄, "남기기"가 나타나고 "남기기"가 하단 내비 위로 보이게 내려온다.
 * 다른 탭이 먼저 기록했으면(already_today) 스토어가 그 기록을 합쳐 완료 카드가 보이므로 이 폼은 따로 할 일이 없다.
 */
export function NewEntryForm({ coach, onMood }: { coach: boolean; onMood?: (mood: Mood) => void }) {
  const t = useTranslations();
  const addEntry = useAppStore((s) => s.addEntry);
  const [mood, setMood] = useState<Mood | null>(null);
  const [note, setNote] = useState("");
  // 힘들어 날에만 묻고, 힘들어가 아니면 도메인이 남기지 않는다
  const [yearLetter, setYearLetter] = useState(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const { pending, failed, submit } = useEntrySubmit(() => {
    // 기분을 고르기 전에는 제출 자체를 막으므로(아래 onSubmit) 여기 오지 않는다
    if (!mood) throw new Error("mood not picked");
    return addEntry({ mood, note, yearLetter });
  }, () => {});

  function pick(next: Mood) {
    const first = mood === null;
    setMood(next);
    onMood?.(next);
    // 처음 고를 때만, 새로 그려진 "남기기"가 내비에 가리면 다음 프레임에 보이게 내린다(여백은 CSS scroll-margin)
    if (first) requestAnimationFrame(() => submitButton.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }));
  }

  return (
    <form className={styles.form} onSubmit={(e) => (mood ? submit(e) : e.preventDefault())}>
      <EntryFields title={t("today.formTitle")} coach={coach} mood={mood} onMood={pick} note={note} onNote={setNote} />
      <YearLetterToggle mood={mood} on={yearLetter} onChange={setYearLetter} />
      {mood !== null && (
        <button ref={submitButton} type="submit" className={styles.primary} disabled={pending}>
          {pending ? t("today.saving") : t("today.leave")}
        </button>
      )}
      {failed && (
        <p className={styles.error} role="alert">
          {t("today.saveFailed")}
        </p>
      )}
    </form>
  );
}
