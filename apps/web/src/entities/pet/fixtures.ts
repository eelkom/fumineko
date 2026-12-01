import type { Mood } from "@fumineko/domain";
import { EPIC_PATTERNS, MOOD_PATTERNS } from "@fumineko/domain";
import { linkColor } from "@/shared/lib/colors";
import type { PetLink } from "./Pet";

/** 스토리·테스트용 허리. 선물 우표 한 장 뒤에 기분이 돌아가며 이어진다. oldGifts면 예전처럼 선물 마디가 둘이다 */
export function sampleLinks(count: number, options: { rareEvery?: number; epicAt?: number; oldGifts?: boolean } = {}): PetLink[] {
  const gifts: PetLink[] = (options.oldGifts ? [0, 1] : [0]).map((i) => ({ id: `gift-${i}`, source: "gift", patternId: "ribbon", rarity: "common" }));
  const rest = Array.from({ length: Math.max(0, count - gifts.length) }, (_, i): PetLink => {
    const mood = ((i % 5) + 1) as Mood;
    if (i === options.epicAt) return { id: `l-${i}`, source: "daily_entry", patternId: EPIC_PATTERNS[i % 3] ?? "gold", rarity: "epic", mood, ground: linkColor(mood) };
    if (i % 7 === 6) return { id: `l-${i}`, source: "focus_timer", patternId: "zigzag", rarity: "common", ground: linkColor("focus") };
    const rare = options.rareEvery ? i % options.rareEvery === options.rareEvery - 1 : false;
    return { id: `l-${i}`, source: "daily_entry", patternId: MOOD_PATTERNS[mood], rarity: rare ? "rare" : "common", mood, ground: linkColor(mood) };
  });
  return [...gifts, ...rest].slice(0, count);
}
