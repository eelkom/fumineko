"use client";

import { MOODS, NOTE_MAX, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useRef } from "react";
import { MoodTile } from "./MoodTile";
import { NotePrompts } from "./NotePrompts";
import { applyPrompt, usePromptIds } from "./prompts";
import styles from "./EntryPanel.module.css";

interface EntryFieldsProps {
  title: string;
  /** 처음 온 사람에게 기분부터 고르라는 안내를 보일지 */
  coach: boolean;
  mood: Mood | null;
  onMood: (mood: Mood) => void;
  note: string;
  onNote: (note: string) => void;
}

/** 새 기록과 고치기가 함께 쓰는 입력: 기분 다섯 칸, 한 줄, 기분을 고른 뒤의 질문 */
export function EntryFields({ title, coach, mood, onMood, note, onNote }: EntryFieldsProps) {
  const t = useTranslations();
  const promptIds = usePromptIds();
  const noteId = useId();
  const coachId = useId();
  const noteInput = useRef<HTMLInputElement>(null);
  const showCoach = coach && mood === null;

  // 질문을 붙인 값이 화면에 반영된 직후, 사용자가 치기 전에 커서를 끝으로 옮긴다
  const caretAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caretAt.current === null) return;
    noteInput.current?.setSelectionRange(caretAt.current, caretAt.current);
    caretAt.current = null;
  });

  function startWith(prompt: string) {
    const next = applyPrompt(note, prompt, NOTE_MAX, promptIds.map((id) => t(`prompts.${id}`)));
    const input = noteInput.current;
    input?.focus();
    if (next === note) {
      // 값이 같으면 다시 그리지 않으니 바로 옮긴다. 표시를 남기면 나중 렌더에서 커서가 튄다
      input?.setSelectionRange(next.length, next.length);
      return;
    }
    caretAt.current = next.length;
    onNote(next);
  }

  return (
    <>
      <fieldset className={styles.moods} data-picked={mood !== null} aria-describedby={showCoach ? coachId : undefined}>
        <legend>
          <h2>{title}</h2>
        </legend>
        {showCoach && (
          <p id={coachId} className={styles.coach}>
            {t("today.coach")}
          </p>
        )}
        {MOODS.map((m) => (
          <label key={m} className={styles.mood}>
            <input type="radio" name="mood" value={m} checked={mood === m} onChange={() => onMood(m)} />
            <MoodTile mood={m} />
            {t(`mood.${m}`)}
          </label>
        ))}
      </fieldset>
      <div className={styles.noteWrap}>
        <label htmlFor={noteId} className={styles.srOnly}>
          {t("today.noteLabel")}
        </label>
        <input
          ref={noteInput}
          id={noteId}
          className={styles.note}
          value={note}
          maxLength={NOTE_MAX}
          placeholder={t("today.notePlaceholder")}
          autoComplete="off"
          onChange={(e) => onNote(e.target.value)}
        />
        <span className={styles.count} aria-hidden="true">
          {note.length}/{NOTE_MAX}
        </span>
      </div>
      {mood !== null && <NotePrompts onPick={startWith} />}
    </>
  );
}
