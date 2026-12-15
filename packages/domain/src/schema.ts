import * as z from "zod/mini";
import {
  CHARACTERS,
  EPIC_PATTERNS,
  FOCUS_PATTERN,
  FRIEND_IDS,
  GIFT_PATTERN,
  HEAD_WEAR,
  MOOD_PATTERNS,
  MOODS,
  NECK_WEAR,
  NICKNAME_MAX_UNITS,
  NOTE_MAX,
  PET_NAME_MAX,
  YARD_ACTIONS,
  YARD_LOG_KINDS,
  YARD_THEMES,
} from "./constants";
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

/** 마당의 수. 한도는 규칙(yard.ts)이 지키고 스키마는 두지 않는다. 한도를 바꾸거나 다른 판의 앱이 쓴 값을 받아도 프로필 전체를 버리지 않게 한다 */
const count = () => z.int().check(z.nonnegative());

/** 후미네 마당의 상태. 기록에서 파생할 수 없는 일(쓰다듬기, 불 끄기, 낙엽 쓸기, 앱을 연 날)이 남긴 것이다. 규칙은 yard.ts */
export const yardSchema = z.object({
  /** 마지막으로 앱을 연 날. 이 날과 오늘 사이가 비운 날이다 */
  lastOpenedOn: z.optional(localDateSchema),
  /** 지금까지 물든 후미 마음 칸 수(흐려진 칸은 빼고 센다) */
  cells: count(),
  /** 오른 단계. 내려가지 않는다 */
  level: count(),
  /** 지금 단계에서 흐려진 칸 수 */
  faded: count(),
  /** 점수를 세는 날과 그날 이미 센 일 */
  dayOn: z.optional(localDateSchema),
  dayDone: z.optional(z.array(z.enum(YARD_ACTIONS))),
  /** 불을 끈 밤(자정을 넘긴 밤은 전날). 그 밤이 지나면 불은 저절로 켜진다 */
  lightsOffOn: z.optional(localDateSchema),
  /** 이틀 이상 비우고 돌아와 아직 쓰다듬지 않았다 */
  sulky: z.optional(z.literal(true)),
  /** 쓸지 않은 낙엽 수 */
  leaves: count(),
  /** 우체통에서 읽지 않은 후미 편지 수 */
  unreadLetters: count(),
  /** 마당에 와서 만난 친구 */
  friendsMet: z.optional(z.array(z.enum(FRIEND_IDS))),
  /** 후미가 나를 부르는 애칭. 개인 정보라 밖으로 보내지 않는다 */
  nickname: z.optional(z.string().check(z.minLength(1), z.maxLength(NICKNAME_MAX_UNITS))),
  /** 오늘 마당에서 일어난 일과 그 시각. 다음 날 처음 열면 비운다 */
  log: z.optional(z.array(z.object({ at: timestamp, kind: z.enum(YARD_LOG_KINDS), friend: z.optional(z.enum(FRIEND_IDS)) }))),
  /** 그날 처음 연 말을 건넨 날. 같은 날 다시 열면 먼저 말하지 않는다 */
  speechOn: z.optional(localDateSchema),
  /** 짧은 후미가 입은 것(머리, 목)과 고른 마당 테마. 다른 판의 앱이 쓴 모르는 값은 프로필을 버리지 않고 그 자리만 비운다 */
  wear: z.optional(
    z.object({
      head: z.optional(z.catch(z.optional(z.enum(HEAD_WEAR)), undefined)),
      neck: z.optional(z.catch(z.optional(z.enum(NECK_WEAR)), undefined)),
      yard: z.optional(z.catch(z.optional(z.enum(YARD_THEMES)), undefined)),
    }),
  ),
  /** 단골일 때 골라 본 옷과 마당(단골 상자). 고른 순서대로 한 번씩 남고, 모르는 값은 상자가 보이지 않게 거른다 */
  tried: z.optional(z.array(z.string())),
  /** 받은 계절 선물(winter-2026처럼 계절과 해) */
  gifts: z.optional(z.array(z.string())),
  /** 마지막으로 알린 계절 선물 */
  giftSeen: z.optional(z.string()),
  /** 체험이 아닌 결제로 단골이었던 적이 있다. 해지한 뒤에도 받은 계절 선물을 입힌다 */
  paid: z.optional(z.boolean()),
  /** 마당을 마지막으로 바꾼 시각. 두 기기의 프로필을 합칠 때 마당은 이 시각이 늦은 쪽을 남긴다 */
  at: z.optional(timestamp),
});
export type YardLogItem = NonNullable<YardState["log"]>[number];
export type YardState = z.infer<typeof yardSchema>;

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
  /** 첫 답장을 편 뒤 오늘 탭에 단골 카드가 온 날. 한 번만 온다 */
  dangolNudgeOn: z.optional(localDateSchema),
  /** 단골 카드를 닫았거나 단골 혜택 보기를 눌렀으면 true. 다시 보이지 않는다 */
  dangolNudgeClosed: z.optional(z.boolean()),
  /** 웹에서 로그인한 직후 앱 안내가 보인 날. 한 번만 온다 */
  appInviteOn: z.optional(localDateSchema),
  /** 후미 탭에서 첫 친구 다음 날의 단골 권유가 보인 날. 한 번만 온다 */
  friendOfferOn: z.optional(localDateSchema),
  /** 후미네 마당의 상태. 처음 마당을 열 때 생긴다 */
  yard: z.optional(yardSchema),
  /** 마당 밖 칸(캐릭터, 알림, 쉬기 같은 설정)을 마지막으로 바꾼 시각. 두 기기의 프로필을 합칠 때 이 칸들은 이 시각이 늦은 쪽을 남긴다 */
  settingsAt: z.optional(timestamp),
});
export type Profile = z.infer<typeof profileSchema>;
