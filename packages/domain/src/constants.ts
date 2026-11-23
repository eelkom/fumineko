/** 마디 하나의 길이(cm). 허리 길이는 마디 수 × 이 값으로만 파생한다. */
export const SEGMENT_CM = 5;
export const NOTE_MAX = 80;
export const GIFT_SEGMENTS = 2;

export const MOODS = [1, 2, 3, 4, 5] as const;
export type Mood = (typeof MOODS)[number];

/** 그날 기분이 마디 무늬를 정한다. 집중 마디는 따로 지그재그다. */
export const MOOD_PATTERNS = { 1: "wave", 2: "dots", 3: "stripe", 4: "knit", 5: "hearts" } as const;
export const FOCUS_PATTERN = "zigzag";
export const GIFT_PATTERN = "ribbon";
export const EPIC_PATTERNS = ["galaxy", "rainbow", "gold"] as const;
