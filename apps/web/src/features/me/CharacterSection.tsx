"use client";

import { CHARACTERS, currentCharacter, noteHistory, notesEnabled, petName, yearLettersEnabled, type CharacterId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import { endsWithConsonant } from "@/shared/lib/koParticle";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/**
 * 짝꿍 고르기. 후미만 두거나 친구 셋 가운데 하나를 짝꿍으로 고른다. 편지와 긴 몸은 늘 후미이고 짝꿍은 담장 위에 산다.
 * 마디와 기록은 그대로다. 누르면 바로 그 칸을 고른 것으로 보이고, 저장에 실패하면 고르기 전 칸으로 돌아간다.
 * 고른 짝꿍 칸에는 물어 온 답장 수(짝꿍 이력은 저장하지 않아 지금까지 받은 답장 수)가 보인다.
 */
export function CharacterSection() {
  const t = useTranslations();
  const fumi = useCharacterName();
  const saved = useAppStore((s) => currentCharacter(s.profiles));
  const choose = useAppStore((s) => s.chooseCharacter);
  const profiles = useAppStore((s) => s.profiles);
  const entries = useAppStore((s) => s.entries);
  const replies = useMemo(() => (notesEnabled(profiles) ? noteHistory(entries, { promise: yearLettersEnabled(profiles) }).size : 0), [entries, profiles]);
  // 저장하는 동안 누른 칸. 저장이 끝나면 비우고 저장된 값을 따른다
  const [pending, setPending] = useState<CharacterId | null>(null);
  const chosen = pending ?? saved;
  const pick = (id: CharacterId) => {
    setPending(id);
    choose(id)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setPending(null));
  };
  return (
    <section className={styles.section} aria-labelledby="me-character">
      <h2 id="me-character" className={styles.heading}>
        {t("me.character")}
      </h2>
      <fieldset className={styles.characters} aria-labelledby="me-character" aria-describedby="me-character-hint">
        {CHARACTERS.map((id) => (
          <label key={id} className={styles.character}>
            <input type="radio" name="character" value={id} checked={id === chosen} onChange={() => pick(id)} className={styles.characterInput} />
            <CharacterFace character={id} size={48} />
            <span>{id === LEAD ? t("me.companionNone", { name: fumi }) : (petName(profiles, id) ?? t(`character.${id}`))}</span>
            {id !== LEAD && id === chosen && <small className={styles.companionCount}>{t("me.companionReplies", { n: replies })}</small>}
          </label>
        ))}
      </fieldset>
      <p id="me-character-hint" className={styles.muted}>
        {t("me.characterHint", { name: fumi, final: endsWithConsonant(fumi) ? "consonant" : "other" })}
      </p>
    </section>
  );
}
