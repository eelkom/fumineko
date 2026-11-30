"use client";

import type { Move } from "@fumineko/pet-geometry";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { latestMoodColor, petLinks } from "@/entities/pet/links";
import { LEAD } from "@/entities/pet/useCharacter";
import { PetPlay } from "@/entities/pet/PetPlay";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

const MOVES = ["surf", "stretch", "roll"] as const satisfies readonly Move[];

/**
 * 함께 지내는 캐릭터와 놀기. 동작 하나가 끝날 때까지 다른 동작은 받지 않는다.
 * 버튼은 disabled 대신 aria-disabled로 막아 키보드 초점을 잃지 않는다.
 */
export function PlaySection() {
  const t = useTranslations("me");
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  const moodColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  const character = LEAD;
  const [move, setMove] = useState<Move | null>(null);
  const busy = move !== null;
  return (
    <section className={styles.section} aria-labelledby="me-play">
      <h2 id="me-play" className={styles.heading}>
        {t("play")}
      </h2>
      <div className={styles.play}>
        <PetPlay links={links} character={character} moodColor={moodColor} move={move} onMoveEnd={() => setMove(null)} />
      </div>
      <div role="group" aria-label={t("movesLabel")} className={styles.moves}>
        {MOVES.map((m) => (
          <button
            key={m}
            type="button"
            className={styles.move}
            aria-pressed={move === m}
            aria-disabled={busy || undefined}
            onClick={() => {
              if (!busy) setMove(m);
            }}
          >
            {t(`moves.${m}`)}
          </button>
        ))}
      </div>
    </section>
  );
}
