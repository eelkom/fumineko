"use client";

import { isLowMood, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FIRST_PROMPT, LOW_MOOD_PROMPTS, otherPrompts, pickPrompts, PROMPT_COUNT, usePromptIds, type PromptId } from "./prompts";
import styles from "./EntryPanel.module.css";

/**
 * 기분을 고른 뒤 보이는 한 줄 질문. 누르면 입력칸 안내 문구가 그 질문이 되고, 질문을 바꾸면 안내도 처음으로 돌아간다.
 * 기분이 낮은 날은 부담 없는 질문 셋만 보이고, 다른 날은 "한 단어만" 뒤에 무작위 질문을 더하며 바꿔 볼 수 있다.
 */
export function NotePrompts({ mood, onPick, onShuffle }: { mood: Mood; onPick: (prompt: string) => void; onShuffle: () => void }) {
  const t = useTranslations();
  const others = otherPrompts(usePromptIds());
  const [ids, setIds] = useState<PromptId[]>(() => pickPrompts(others, Math.random));
  const low = isLowMood(mood);
  const shown: readonly PromptId[] = low ? LOW_MOOD_PROMPTS : [FIRST_PROMPT, ...ids];
  return (
    <div className={styles.prompts} role="group" aria-label={t("today.promptGroup")}>
      {shown.map((id) => (
        <button key={id} type="button" className={styles.prompt} onClick={() => onPick(t(`prompts.${id}`))}>
          {t(`prompts.${id}`)}
        </button>
      ))}
      {!low && (
        <button type="button" className={styles.promptMore} aria-label={t("today.morePrompts")} onClick={() => {
            setIds(pickPrompts(others, Math.random, PROMPT_COUNT, ids));
            onShuffle();
          }}>
          <span aria-hidden="true">↻</span>
        </button>
      )}
    </div>
  );
}
