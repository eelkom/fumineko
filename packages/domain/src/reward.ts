import { FOCUS_PATTERN, MOOD_PATTERNS, type CharacterId, type Mood } from "./constants";
import { isCrisisDay } from "./crisis";
import type { LocalDate } from "./localDate";
import { latestEntryByDate } from "./note";
import { currentCharacter } from "./profile";
import { isActive } from "./records";
import type { Entry, PatternId, Rarity, Segment } from "./schema";

export interface Pattern {
  rarity: Rarity;
  patternId: PatternId;
}

/** 무늬는 뽑지 않는다. 그날 기분이 무늬를 정하고, 기분이 없으면 집중 마디다. 같은 입력이면 늘 같은 무늬이고 희귀도는 늘 common이다. */
export const patternFor = (mood?: Mood): Pattern => ({ rarity: "common", patternId: mood ? MOOD_PATTERNS[mood] : FOCUS_PATTERN });

/** 흔적을 남기러 들르는 친구. 차례는 이 순서로 돈다 */
export const FRIENDS = ["soba", "pote", "yuzu"] as const satisfies readonly CharacterId[];
export type FriendId = (typeof FRIENDS)[number];

/**
 * 짝꿍: 후미 곁(무대 담장 위)에 사는 친구. 편지와 긴 몸은 늘 후미이고, 프로필에 고른 캐릭터가 친구면 그 친구가 짝꿍이다.
 * 후미를 골랐거나 고른 적이 없으면 짝꿍이 없다. 예전에 "함께 지낼 친구"로 골라 둔 친구도 그대로 짝꿍이 된다
 */
export function currentCompanion(profiles: Parameters<typeof currentCharacter>[0]): FriendId | null {
  const chosen = currentCharacter(profiles);
  return (FRIENDS as readonly string[]).includes(chosen) ? (chosen as FriendId) : null;
}

/**
 * 오늘 들른 친구 하나. 오늘 기록한 뒤에만 오고, 위기 신호가 보인 날에는 오지 않는다.
 * 짝꿍(character, 짝꿍이 없으면 후미)을 뺀 친구 가운데 전날까지 받은 마디 수(예시와 지운 마디 제외)에 1을 더한 수의 나머지 번째다.
 * 전날까지로 세므로 그날 마디가 더 생겨도 친구가 바뀌지 않는다. 쪽지를 껐으면 소인을 찍을 곳이 없어 포테는 오지 않는다.
 * 난수와 확률을 쓰지 않는다.
 */
export function visitingFriend(
  data: { entries: readonly Entry[]; segments: readonly Segment[]; character: CharacterId; notesOn?: boolean },
  today: LocalDate,
): FriendId | null {
  if (!latestEntryByDate(data.entries).has(today) || isCrisisDay(data.entries, today)) return null;
  const visitors = FRIENDS.filter((f) => f !== data.character && (data.notesOn !== false || f !== "pote"));
  const before = data.segments.filter((s) => isActive(s) && !s.isSample && s.earnedLocalDate < today).length;
  return visitors[(before + 1) % visitors.length] ?? null;
}
