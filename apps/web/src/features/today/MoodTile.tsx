import { FRAME } from "@fumineko/pet-geometry";
import { MOOD_PATTERNS, type Mood } from "@fumineko/domain";
import { Motif } from "@/entities/pet/art";
import { linkColor } from "@/shared/lib/colors";
import styles from "./EntryPanel.module.css";

/** 기분 칸은 그날 마디가 입을 천 조각이다: 기분 색 위에 흰 무늬 */
export function MoodTile({ mood }: { mood: Mood }) {
  return (
    <i className={styles.tile} style={{ background: linkColor(mood) }} aria-hidden="true">
      <svg viewBox={`0 ${FRAME.bodyY - 7} 40 40`}>
        <Motif patternId={MOOD_PATTERNS[mood]} ink="#fff" />
      </svg>
    </i>
  );
}
