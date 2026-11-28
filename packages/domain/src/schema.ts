import * as z from "zod/mini";
import { CHARACTERS, EPIC_PATTERNS, PET_NAME_MAX, FOCUS_PATTERN, GIFT_PATTERN, MOOD_PATTERNS, MOODS, NOTE_MAX } from "./constants";
import { isLocalDate } from "./localDate";

/** 날짜 판정은 localDate.ts 하나에 두고 스키마는 그것을 부른다(화면 첫 진입에는 zod 없이 isLocalDate만 쓴다) */
export const localDateSchema = z.string().check(z.refine(isLocalDate));
const timestamp = z.iso.datetime();

/** 모든 저장 레코드의 공통 필드. 동기화는 id로 맞추고 updatedAt이 늦은 쪽을 남긴다. */
export const recordMetaSchema = z.object({
  id: z.uuid(),
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: z.optional(timestamp),
});
export type RecordMeta = z.infer<typeof recordMetaSchema>;

export const moodSchema = z.union(MOODS.map((m) => z.literal(m)));

export const entrySchema = z.extend(recordMetaSchema, {
  localDate: localDateSchema,
  mood: moodSchema,
  note: z.optional(z.string().check(z.maxLength(NOTE_MAX))),
  /** 그날 받은 쪽지를 간직했다 */
  noteKept: z.optional(z.literal(true)),
  /** 힘들어 날에도 1년 뒤 이 편지를 받는다(다른 기분은 늘 받으므로 힘들어 날에만 남긴다) */
  yearLetter: z.optional(z.literal(true)),
  isSample: z.optional(z.boolean()),
});
export type Entry = z.infer<typeof entrySchema>;

export const patternIdSchema = z.enum([
  GIFT_PATTERN,
  FOCUS_PATTERN,
  ...Object.values(MOOD_PATTERNS),
  ...EPIC_PATTERNS,
]);
export type PatternId = z.infer<typeof patternIdSchema>;
/** 새 마디는 늘 common이다. rare와 epic은 이미 그 값을 지닌 마디와 백업을 읽으려고 남긴다. */
export const raritySchema = z.enum(["common", "rare", "epic"]);
export type Rarity = z.infer<typeof raritySchema>;

export const segmentSchema = z.extend(recordMetaSchema, {
  source: z.enum(["gift", "daily_entry", "focus_timer"]),
  patternId: patternIdSchema,
  rarity: raritySchema,
  earnedLocalDate: localDateSchema,
  /** 마디를 만든 기록이나 타이머의 id */
  refId: z.optional(z.uuid()),
  isSample: z.optional(z.boolean()),
});
export type Segment = z.infer<typeof segmentSchema>;
export type SegmentSource = Segment["source"];

export const timerSessionSchema = z.extend(recordMetaSchema, {
  plannedSec: z.number().check(z.int(), z.positive()),
  startedAt: timestamp,
  endedAt: z.optional(timestamp),
  endedLocalDate: z.optional(localDateSchema),
  status: z.enum(["running", "completed", "abandoned"]),
});
export type TimerSession = z.infer<typeof timerSessionSchema>;

/** 기기마다 하나인 프로필(고정 id). 고른 캐릭터(짝꿍)와 설정을 담는다 */
export const profileSchema = z.extend(recordMetaSchema, {
  /** 고른 캐릭터. 친구면 그 친구가 짝꿍이고, 후미면 짝꿍이 없다(주인공은 늘 후미). 예전 "함께 지낼 친구"와 같은 칸이다 */
  character: z.enum(CHARACTERS),
  /** 오늘의 쪽지를 끈 경우만 true. 없으면 받는다 */
  notesOff: z.optional(z.boolean()),
  /** 1년 배달을 끈 경우만 true. 없으면 받는다 */
  yearLettersOff: z.optional(z.boolean()),
  /** 후미의 소식을 끈 경우만 true. 없으면 받는다 */
  newsOff: z.optional(z.boolean()),
  /** 사용자가 지어 준 캐릭터 이름. 캐릭터마다 하나이고, 없으면 언어별 기본 이름을 쓴다. 개인 정보라 밖으로 보내지 않는다 */
  names: z.optional(z.partialRecord(z.enum(CHARACTERS), z.string().check(z.minLength(1), z.maxLength(PET_NAME_MAX * 2)))),
  /** 예전 환영 한 장을 넘긴 시각. 환영 장은 없어졌고, 이미 저장된 프로필을 읽으려고 남긴다 */
  welcomedAt: z.optional(timestamp),
  /** 첫 쪽지 아래 이름 칸에서 이름을 정하거나 건너뛰었으면 true. 이름 칸은 다시 보이지 않는다 */
  namePromptDone: z.optional(z.boolean()),
  /** 마지막으로 "오늘은 쉬기"를 누른 날. 그날 기록이 없으면 그날은 쉬는 날이다 */
  restedOn: z.optional(localDateSchema),
  /** 로그인 권유가 마지막으로 보인 날 */
  loginPromptOn: z.optional(localDateSchema),
  /** 로그인 권유가 보인 날의 수 */
  loginPromptCount: z.optional(z.int().check(z.nonnegative())),
  /** 로그인 권유를 닫은 날. 그날은 다시 보이지 않는다 */
  loginPromptClosedOn: z.optional(localDateSchema),
  /** 홈 화면 안내가 보인 날. 한 번만 온다 */
  homeScreenHintOn: z.optional(localDateSchema),
  /** 앱 안 브라우저에서 바깥 브라우저로 옮기기 안내가 보인 날. 한 번만 온다 */
  moveOutHintOn: z.optional(localDateSchema),
  /** 웹에서 "앱 나오면 알려 주세요"를 신청한 날. 한 번 신청하면 신청한 상태로 보인다 */
  appNoticeOn: z.optional(localDateSchema),
});
export type Profile = z.infer<typeof profileSchema>;
