"use client";

import { isActive, MOODS, NOTE_MAX, SEGMENT_CM, type Entry, type Mood } from "@nobinobi/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "./formatLength";
import { MoodTile } from "./MoodTile";
import { NotePrompts } from "./NotePrompts";
import { applyPrompt, PROMPT_IDS } from "./prompts";
import { entryOn } from "./selectors";
import styles from "./EntryPanel.module.css";

/**
 * 오늘 기록. 오늘 기록이 없으면 폼, 있으면 완료 카드와 고치기.
 * 고른 기분과 한 줄은 이 폼의 지역 상태이고, 제출할 때만 스토어 액션을 부른다(ADR 0006).
 */
export function EntryPanel() {
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const todays = useMemo(() => entryOn(entries, today), [entries, today]);
  // 기록이 하나도 없으면 처음 온 사람이다. 따로 저장하지 않고 기록에서 파생한다
  const firstTime = useMemo(() => !entries.some((e) => isActive(e) && !e.isSample), [entries]);
  const [editing, setEditing] = useState(false);

  if (todays && !editing) return <DoneCard entry={todays} onEdit={() => setEditing(true)} />;
  return <EntryForm key={editing ? "edit" : "new"} editing={editing && todays ? todays : null} coach={firstTime} onDone={() => setEditing(false)} />;
}

function DoneCard({ entry, onEdit }: { entry: Entry; onEdit: () => void }) {
  const t = useTranslations();
  const titleId = useId();
  return (
    <section className={styles.done} aria-labelledby={titleId}>
      <MoodTile mood={entry.mood} />
      <div className={styles.doneText}>
        <h2 id={titleId}>{t("today.doneTitle", { mood: t(`mood.${entry.mood}`) })}</h2>
        <p>{entry.note ?? t("today.noNote")}</p>
      </div>
      <button type="button" className={styles.ghost} onClick={onEdit}>
        {t("today.edit")}
      </button>
    </section>
  );
}

function EntryForm({ editing, coach, onDone }: { editing: Entry | null; coach: boolean; onDone: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const addEntry = useAppStore((s) => s.addEntry);
  const editEntry = useAppStore((s) => s.editEntry);
  const [mood, setMood] = useState<Mood | null>(editing?.mood ?? null);
  const [note, setNote] = useState(editing?.note ?? "");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const noteId = useId();
  const coachId = useId();
  const noteInput = useRef<HTMLInputElement>(null);
  const showCoach = coach && !editing && mood === null;

  // 질문을 붙인 값이 화면에 반영된 직후, 사용자가 치기 전에 커서를 끝으로 옮긴다
  const caretAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caretAt.current === null) return;
    noteInput.current?.setSelectionRange(caretAt.current, caretAt.current);
    caretAt.current = null;
  });

  function startWith(prompt: string) {
    const next = applyPrompt(note, prompt, NOTE_MAX, PROMPT_IDS.map((id) => t(`prompts.${id}`)));
    const input = noteInput.current;
    input?.focus();
    if (next === note) {
      // 값이 같으면 다시 그리지 않으니 바로 옮긴다. 표시를 남기면 나중 렌더에서 커서가 튄다
      input?.setSelectionRange(next.length, next.length);
      return;
    }
    caretAt.current = next.length;
    setNote(next);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!mood || pending) return;
    setPending(true);
    setFailed(false);
    try {
      const result = editing ? await editEntry(editing.id, { mood, note }) : await addEntry({ mood, note });
      // 고칠 기록이 없으면 저장하지 못한 것과 같다: 입력을 그대로 두고 알린다
      if (!result.ok && result.reason === "not_found") {
        setFailed(true);
        return;
      }
      // already_today: 다른 탭이 먼저 기록했다. 스토어가 그 기록을 합쳐 완료 카드가 보이므로 폼을 닫기만 한다
      onDone();
    } catch (error) {
      // 저장하지 못하면 고른 기분과 한 줄을 그대로 두고 다시 누르게 한다
      reportError(error instanceof Error ? error : new Error(String(error)));
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <fieldset className={styles.moods} data-picked={mood !== null} aria-describedby={showCoach ? coachId : undefined}>
        <legend>
          <h2>{editing ? t("today.editTitle") : t("today.formTitle")}</h2>
        </legend>
        {showCoach && (
          <p id={coachId} className={styles.coach}>
            {t("today.coach")}
          </p>
        )}
        {MOODS.map((m) => (
          <label key={m} className={styles.mood}>
            <input type="radio" name="mood" value={m} checked={mood === m} onChange={() => setMood(m)} />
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
          onChange={(e) => setNote(e.target.value)}
        />
        <span className={styles.count} aria-hidden="true">
          {note.length}/{NOTE_MAX}
        </span>
      </div>
      {mood !== null && <NotePrompts onPick={startWith} />}
      <button type="submit" className={styles.primary} disabled={!mood || pending}>
        {pending ? t("today.saving") : editing ? t("today.save") : t("today.grow", { length: formatLength(SEGMENT_CM, locale) })}
      </button>
      {editing && (
        <button type="button" className={styles.link} onClick={onDone}>
          {t("today.cancelEdit")}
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
