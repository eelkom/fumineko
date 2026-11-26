/** 마디 하나의 길이(cm). 허리 길이는 마디 수 × 이 값으로만 파생한다. */
export const SEGMENT_CM = 5;
export const NOTE_MAX = 80;
export const GIFT_SEGMENTS = 2;

/**
 * 이름은 화면 문구라 `packages/i18n`이 id로 찾는다.
 * 작은 목표는 쪽지 아래 한 줄로만 알리고, 큰 목표만 화면을 덮는 축하 창을 연다.
 */
export const MILESTONES = [
  { id: "sausage", cm: 15, size: "small" },
  { id: "baguette", cm: 65, size: "small" },
  { id: "sofa", cm: 200, size: "small" },
  { id: "car", cm: 450, size: "small" },
  { id: "bus", cm: 1200, size: "big" },
  { id: "whale", cm: 2500, size: "big" },
] as const;
export type Milestone = (typeof MILESTONES)[number];

export const MOODS = [1, 2, 3, 4, 5] as const;
export type Mood = (typeof MOODS)[number];

/** 그날 기분이 마디 무늬를 정한다. 집중 마디는 따로 지그재그다. */
export const MOOD_PATTERNS = { 1: "wave", 2: "dots", 3: "stripe", 4: "knit", 5: "hearts" } as const;
export const FOCUS_PATTERN = "zigzag";
export const GIFT_PATTERN = "ribbon";
export const EPIC_PATTERNS = ["galaxy", "rainbow", "gold"] as const;

export const REWARD_ODDS = { epic: 0.05, rare: 0.17, friendVisit: 0.12 } as const;

/** 25분 집중이면 임시 마디 5개. 짧은 집중도 눈에 보이도록 최소 2개. */
export const FOCUS_SEC_PER_TEMP_SEGMENT = 300;
export const FOCUS_MIN_TEMP_SEGMENTS = 2;

/** 함께 지내는 캐릭터. 기본은 후미이고 친구 셋을 고를 수 있다. 이름은 화면 문구라 `packages/i18n`이 id로 찾는다. */
export const CHARACTERS = ["fumi", "maki", "hanko", "shiori"] as const;
export type CharacterId = (typeof CHARACTERS)[number];
export const DEFAULT_CHARACTER: CharacterId = "fumi";

/**
 * 오늘의 쪽지 풀. 문구는 `packages/i18n`의 `note.items`가 id로 찾는다.
 * 위로하고 허용하는 쪽지(comfort)와 함께 기뻐하는 쪽지(joy)로 나눈다.
 */
export const NOTE_POOLS = {
  comfort: ["c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09", "c10", "c11", "c12", "c13", "c14"],
  joy: ["j01", "j02", "j03", "j04", "j05", "j06", "j07", "j08"],
} as const;
export type NoteId = (typeof NOTE_POOLS)[keyof typeof NOTE_POOLS][number];
/** 최근에 받은 이만큼의 쪽지는 다시 나오지 않는다. 위로 풀보다 작아야 기분 1~3인 날에도 고를 쪽지가 남는다 */
export const NOTE_RECENT_EXCLUDE = 7;

/** 사용자가 지어 주는 캐릭터 이름의 최대 글자 수. 코드 포인트 단위로 센다(🐱 같은 이모지는 한 글자, 여러 사람을 이은 이모지는 여러 글자) */
export const PET_NAME_MAX = 10;
