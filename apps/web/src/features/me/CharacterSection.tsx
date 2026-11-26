"use client";

import { CHARACTERS, petName, type CharacterId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/**
 * 함께 지낼 친구 고르기. 넷 가운데 하나를 고르면 오늘 화면과 놀기 무대의 캐릭터가 바뀐다.
 * 마디와 기록은 그대로다. 누르면 바로 그 칸을 고른 것으로 보이고, 저장에 실패하면 고르기 전 칸으로 돌아간다.
 */
export function CharacterSection() {
  const t = useTranslations();
  const saved = useCharacter();
  const choose = useAppStore((s) => s.chooseCharacter);
  const profiles = useAppStore((s) => s.profiles);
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
            <span>{petName(profiles, id) ?? t(`character.${id}`)}</span>
          </label>
        ))}
      </fieldset>
      <p id="me-character-hint" className={styles.muted}>
        {t("me.characterHint")}
      </p>
    </section>
  );
}
