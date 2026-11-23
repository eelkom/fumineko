import { EPIC_PATTERNS, FOCUS_PATTERN, MOOD_PATTERNS, REWARD_ODDS, type Mood } from "./constants";
import type { PatternId, Rarity } from "./schema";

export interface Pattern {
  rarity: Rarity;
  patternId: PatternId;
}

/** 희귀도를 먼저 뽑는다. epic은 특별 무늬, 나머지는 기분 무늬(rare는 금빛 테두리가 붙는다). 기분이 없으면 집중 마디다. */
export function rollPattern(random: () => number, mood?: Mood): Pattern {
  const r = random();
  if (r < REWARD_ODDS.epic) {
    const i = Math.floor(random() * EPIC_PATTERNS.length) % EPIC_PATTERNS.length;
    return { rarity: "epic", patternId: EPIC_PATTERNS[i] ?? "gold" };
  }
  const rarity: Rarity = r < REWARD_ODDS.epic + REWARD_ODDS.rare ? "rare" : "common";
  return { rarity, patternId: mood ? MOOD_PATTERNS[mood] : FOCUS_PATTERN };
}

export const rollFriendVisit = (random: () => number): boolean => random() < REWARD_ODDS.friendVisit;
