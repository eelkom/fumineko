"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { pickPrompts, PROMPT_COUNT, usePromptIds, type PromptId } from "./prompts";
import styles from "./EntryPanel.module.css";

/** 기분을 고른 뒤 보이는 한 줄 질문. 누르면 그 질문으로 한 줄을 시작한다 */
export function NotePrompts({ onPick }: { onPick: (prompt: string) => void }) {
  const t = useTranslations();
  const all = usePromptIds();
  const [ids, setIds] = useState<PromptId[]>(() => pickPrompts(all, Math.random));
  return (
    <div className={styles.prompts} role="group" aria-label={t("today.promptGroup")}>
      {ids.map((id) => (
        <button key={id} type="button" className={styles.prompt} onClick={() => onPick(t(`prompts.${id}`))}>
          {t(`prompts.${id}`)}
        </button>
      ))}
      <button type="button" className={styles.promptMore} aria-label={t("today.morePrompts")} onClick={() => setIds(pickPrompts(all, Math.random, PROMPT_COUNT, ids))}>
        <span aria-hidden="true">↻</span>
      </button>
    </div>
  );
}
