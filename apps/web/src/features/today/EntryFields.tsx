"use client";

import { clampNote, MOODS, noteInputMax, noteLength, type Mood } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { Stamp } from "@/entities/stamp/Stamp";
import { NotePrompts } from "./NotePrompts";
import styles from "./EntryPanel.module.css";

interface EntryFieldsProps {
  title: string;
  /** 시트 제목이 이미 같은 말을 할 때 그룹 이름만 남기고 화면에서는 숨긴다 */
  titleHidden?: boolean;
  /** 처음 온 사람에게 기분부터 고르라는 안내를 보일지 */
  coach: boolean;
  mood: Mood | null;
  onMood: (mood: Mood) => void;
  note: string;
  onNote: (note: string) => void;
  /** 고치는 기록에 이미 있던 한 줄. 지금 한도보다 길면 그 길이까지 그대로 둔다 */
  savedNote?: string;
}

/** 새 봉투와 고치기가 함께 쓰는 입력: 기분 우표 다섯 칸, 그리고 우표를 고른 뒤에만 보이는 질문과 한 줄 */
export function EntryFields({ title, titleHidden = false, coach, mood, onMood, note, onNote, savedNote = "" }: EntryFieldsProps) {
  const t = useTranslations();
  const max = noteInputMax(useLocale(), savedNote);
  const noteId = useId();
  const coachId = useId();
  const hintId = useId();
  const noteInput = useRef<HTMLInputElement>(null);
  const showCoach = coach && mood === null;
  // 질문은 입력칸에 글을 넣지 않고 안내 문구만 바꾼다. 질문 글이 한 줄로 저장되지 않는다.
  // 기분이나 질문 목록이 바뀌면 보이지 않게 된 질문이 안내에 남지 않도록 처음 안내로 돌린다
  const [prompt, setPrompt] = useState<string | null>(null);

  function choosePrompt(picked: string) {
    setPrompt(picked);
    noteInput.current?.focus();
  }

  return (
    <>
      <fieldset className={styles.moods} data-picked={mood !== null} aria-describedby={showCoach ? coachId : undefined}>
        {titleHidden ? (
          // 시트 제목이 같은 말을 하므로 제목을 겹쳐 두지 않고 그룹 이름으로만 둔다
          <legend className={styles.srOnly}>{title}</legend>
        ) : (
          <legend>
            <h2>
              {title}
              {mood !== null && (
                <>
                  {/* 고른 칸은 라디오가 이미 알리므로 그룹 이름에는 넣지 않는다 */}
                  <span className={styles.moodName} aria-hidden="true">
                    {t(`mood.${mood}`)}
                  </span>
                </>
              )}
            </h2>
          </legend>
        )}
        {showCoach && (
          <p id={coachId} className={styles.coach}>
            {t("today.coach")}
          </p>
        )}
        {MOODS.map((m) => (
          <label key={m} className={styles.mood}>
            <input type="radio" name="mood" value={m} checked={mood === m} onChange={() => {
                setPrompt(null);
                onMood(m);
              }} />
            <Stamp kind={m} size="L" className={styles.tile} />
            {t(`mood.${m}`)}
          </label>
        ))}
      </fieldset>
      {mood !== null && (
        <>
          <NotePrompts mood={mood} onPick={choosePrompt} onShuffle={() => setPrompt(null)} />
          <div className={styles.noteWrap}>
            <label htmlFor={noteId} className={styles.srOnly}>
              {t("today.noteLabel")}
            </label>
            <input
              ref={noteInput}
              id={noteId}
              className={styles.note}
              value={note}
              placeholder={prompt === null ? t("today.notePlaceholder") : t("today.promptPlaceholder", { prompt })}
              autoComplete="off"
              aria-describedby={hintId}
              onChange={(e) => onNote(clampNote(e.target.value, max))}
            />
            {/* 글자 수는 칸 안 오른쪽에 보인다. 칸의 설명으로 이어 두어 화면 낭독기가 칸에 들어갈 때 읽는다 */}
            <span className={styles.count} aria-hidden="true">
              {noteLength(note)}/{max}
            </span>
            <p id={hintId} className={styles.hint}>
              {t("today.noteOptional")} <span className={styles.srOnly}>{t("today.noteCount", { count: noteLength(note), max })}</span>
            </p>
          </div>
        </>
      )}
    </>
  );
}
