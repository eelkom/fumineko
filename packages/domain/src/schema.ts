import { z } from "zod";
import { EPIC_PATTERNS, FOCUS_PATTERN, GIFT_PATTERN, MOOD_PATTERNS, MOODS, NOTE_MAX } from "./constants";

export const localDateSchema = z.iso.date();
const timestamp = z.iso.datetime();

/** 모든 저장 레코드의 공통 필드. 동기화는 id로 맞추고 updatedAt이 늦은 쪽을 남긴다. */
export const recordMetaSchema = z.object({
  id: z.uuid(),
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.optional(),
});
export type RecordMeta = z.infer<typeof recordMetaSchema>;

export const moodSchema = z.union(MOODS.map((m) => z.literal(m)));

export const entrySchema = recordMetaSchema.extend({
  localDate: localDateSchema,
  mood: moodSchema,
  note: z.string().max(NOTE_MAX).optional(),
  isSample: z.boolean().optional(),
});
export type Entry = z.infer<typeof entrySchema>;

export const patternIdSchema = z.enum([
  GIFT_PATTERN,
  FOCUS_PATTERN,
  ...Object.values(MOOD_PATTERNS),
  ...EPIC_PATTERNS,
]);
export type PatternId = z.infer<typeof patternIdSchema>;
export const raritySchema = z.enum(["common", "rare", "epic"]);
export type Rarity = z.infer<typeof raritySchema>;

export const segmentSchema = recordMetaSchema.extend({
  source: z.enum(["gift", "daily_entry", "focus_timer"]),
  patternId: patternIdSchema,
  rarity: raritySchema,
  earnedLocalDate: localDateSchema,
  /** 마디를 만든 기록이나 타이머의 id */
  refId: z.uuid().optional(),
  isSample: z.boolean().optional(),
});
export type Segment = z.infer<typeof segmentSchema>;
export type SegmentSource = Segment["source"];

export const timerSessionSchema = recordMetaSchema.extend({
  plannedSec: z.number().int().positive(),
  startedAt: timestamp,
  endedAt: timestamp.optional(),
  endedLocalDate: localDateSchema.optional(),
  status: z.enum(["running", "completed", "abandoned"]),
});
export type TimerSession = z.infer<typeof timerSessionSchema>;
