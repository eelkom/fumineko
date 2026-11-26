import { FOCUS_PATTERN, MOOD_PATTERNS, type Mood } from "./constants";
import type { PatternId, Rarity } from "./schema";

export interface Pattern {
  rarity: Rarity;
  patternId: PatternId;
}

/** 무늬는 뽑지 않는다. 그날 기분이 무늬를 정하고, 기분이 없으면 집중 마디다. 같은 입력이면 늘 같은 무늬이고 희귀도는 늘 common이다. */
export const patternFor = (mood?: Mood): Pattern => ({ rarity: "common", patternId: mood ? MOOD_PATTERNS[mood] : FOCUS_PATTERN });
