"use client";

import type { Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryFields } from "./EntryFields";
import { useEntrySubmit } from "./useEntrySubmit";
import { YearLetterToggle } from "./YearLetterToggle";
import styles from "./EntryPanel.module.css";

/**
 * 오늘 후미에게 보내는 봉투. 기분 우표를 고르면 질문과 한 줄, 보내기 단추가 나타나고 보내기 단추가 하단 내비 위로 보이게 내려온다.
 * 다른 탭이 먼저 기록했으면(already_today) 스토어가 그 기록을 합쳐 완료 카드가 보이므로 이 폼은 따로 할 일이 없다.
 */
export function NewEntryForm({ coach, onMood, focusMoods = false }: { coach: boolean; onMood?: (mood: Mood) => void; focusMoods?: boolean }) {
  const t = useTranslations();
  const fumi = useCharacterName();
  const addEntry = useAppStore((s) => s.addEntry);
  const restToday = useAppStore((s) => s.restToday);
  const [restFailed, setRestFailed] = useState(false);
  const startRest = async () => {
    setRestFailed(false);
    try {
      await restToday();
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)));
      setRestFailed(true);
    }
  };
  const [mood, setMood] = useState<Mood | null>(null);
  const [note, setNote] = useState("");
  // 힘들어 날에만 묻고, 힘들어가 아니면 도메인이 남기지 않는다
  const [yearLetter, setYearLetter] = useState(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const form = useRef<HTMLFormElement>(null);
  // 쉬기를 거두고("기록하기") 돌아왔으면 사라진 버튼 대신 첫 기분 칸에 초점을 둔다
  useEffect(() => {
    if (focusMoods) form.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
  }, [focusMoods]);
  const { pending, failed, submit } = useEntrySubmit(() => {
    // 기분을 고르기 전에는 제출 자체를 막으므로(아래 onSubmit) 여기 오지 않는다
    if (!mood) throw new Error("mood not picked");
    return addEntry({ mood, note, yearLetter });
  }, () => {});

  function pick(next: Mood) {
    const first = mood === null;
    setRestFailed(false);
    setMood(next);
    onMood?.(next);
    // 처음 고를 때만, 새로 그려진 보내기 단추가 내비에 가리면 다음 프레임에 보이게 내린다(여백은 CSS scroll-margin)
    if (first) requestAnimationFrame(() => submitButton.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }));
  }

  return (
    <form ref={form} className={styles.form} onSubmit={(e) => (mood ? submit(e) : e.preventDefault())}>
      <EntryFields title={t("today.formTitle")} coach={coach} mood={mood} onMood={pick} note={note} onNote={setNote} />
      {/* 기분을 고르기 전에만, 기록할 마음이 없는 날을 쉬는 날로 남기는 길 */}
      {mood === null && (
        <button type="button" className={styles.restLink} onClick={startRest}>
          {t("today.rest")}
        </button>
      )}
      <YearLetterToggle mood={mood} on={yearLetter} onChange={setYearLetter} />
      {mood !== null && (
        <button ref={submitButton} type="submit" className={styles.primary} disabled={pending}>
          {pending ? t("today.saving") : t("today.leave", { name: fumi })}
        </button>
      )}
      {(failed || restFailed) && (
        <p className={styles.error} role="alert">
          {t("today.saveFailed")}
        </p>
      )}
    </form>
  );
}
