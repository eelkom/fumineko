import { GIFT_PATTERN, GIFT_SEGMENTS, HARD_MOOD, NOTE_INPUT_MAX, NOTE_INPUT_MAX_EN, NOTE_MAX, type Mood } from "./constants";
import type { DomainDeps } from "./deps";
import { toLocalDate, type LocalDate } from "./localDate";
import { newMeta, touch } from "./records";
import { patternFor, type Pattern } from "./reward";
import type { Entry, Segment, SegmentSource } from "./schema";

/** 시계를 한 번만 읽어 createdAt과 날짜가 자정 경계에서 어긋나지 않게 한다. */
const atOnce = (deps: DomainDeps) => {
  const at = deps.now();
  return { meta: newMeta({ uuid: deps.uuid, now: () => at }), localDate: toLocalDate(at) };
};

/** 한 줄의 글자 수. 코드 포인트로 세어 이모지 하나가 한 글자다 */
export const noteLength = (note: string): number => [...note].length;

/**
 * 한 줄 입력의 한도. 화면 언어가 영어면 60자, 그 밖은 30자다.
 * 이미 그보다 긴 옛 한 줄을 고칠 때는 그 길이까지 두어 그대로 저장해도 잘리지 않는다
 */
export function noteInputMax(locale: string, current = ""): number {
  const base = locale.startsWith("en") ? NOTE_INPUT_MAX_EN : NOTE_INPUT_MAX;
  return Math.max(base, noteLength(current));
}

/** 한도를 넘는 입력을 코드 포인트 단위로 자른다. 이모지를 반으로 자르지 않는다 */
export const clampNote = (note: string, max: number): string => (noteLength(note) > max ? [...note].slice(0, max).join("") : note);

/** 한 줄은 앞뒤 공백을 지우고 최대 길이로 자른다. 비면 남기지 않는다 */
const cleanNote = (note: string | undefined) => (note ?? "").trim().slice(0, NOTE_MAX);

/** 힘들어 날에만 1년 뒤 받기를 남긴다. 고를 값이 없으면 지금 값을 이어 간다 */
const yearLetterFor = (mood: Mood, wanted: boolean | undefined) => (wanted && mood === HARD_MOOD ? { yearLetter: true as const } : {});

export function createEntry(deps: DomainDeps, input: { mood: Mood; note?: string; yearLetter?: boolean }): Entry {
  const note = cleanNote(input.note);
  const { meta, localDate } = atOnce(deps);
  return {
    ...meta,
    localDate,
    mood: input.mood,
    ...(note ? { note } : {}),
    ...yearLetterFor(input.mood, input.yearLetter),
  };
}

/**
 * 기록을 고친다. 날짜와 마디는 그대로이고, 한 줄을 지우면 note가 빠진다.
 * 1년 뒤 받기는 힘들어로 남을 때만 남고(값을 주지 않으면 지금 값을 이어 간다), 다른 기분으로 고치면 빠진다.
 */
export function editEntry(entry: Entry, input: { mood: Mood; note?: string; yearLetter?: boolean }, now: Date): Entry {
  const { note: _old, yearLetter: wasYearLetter, ...rest } = entry;
  const note = cleanNote(input.note);
  return touch(rest as Entry, { mood: input.mood, ...(note ? { note } : {}), ...yearLetterFor(input.mood, input.yearLetter ?? wasYearLetter) }, now);
}

/**
 * 기록의 기분을 고쳤을 때 그 기록 마디의 무늬를 새 기분 무늬로 바꾼다. 무늬는 그날 고른 기분이 정하기 때문이다.
 * 기록 마디가 아니거나 이미 그 무늬면 그대로 돌려준다.
 */
export function repatternSegment(segment: Segment, mood: Mood, now: Date): Segment {
  const { patternId } = patternFor(mood);
  if (segment.source !== "daily_entry" || segment.patternId === patternId) return segment;
  return touch(segment, { patternId, rarity: "common" }, now);
}

/** 그날 받은 쪽지를 간직하거나 푼다. 푼 기록에는 필드를 남기지 않는다 */
export function keepNote(entry: Entry, kept: boolean, now: Date): Entry {
  const { noteKept: _old, ...rest } = entry;
  return touch(rest as Entry, kept ? { noteKept: true } : {}, now);
}

export function createSegment(
  deps: DomainDeps,
  input: { source: SegmentSource; refId?: string; mood?: Mood; pattern?: Pattern },
): Segment {
  const { rarity, patternId } = input.pattern ?? patternFor(input.mood);
  const { meta, localDate } = atOnce(deps);
  return {
    ...meta,
    source: input.source,
    patternId,
    rarity,
    earnedLocalDate: localDate,
    ...(input.refId ? { refId: input.refId } : {}),
  };
}

/**
 * 처음 열었을 때 받는 선물 마디. id를 고정해 두 탭이 동시에 처음 열거나 게스트 기록을 계정에 합쳐도
 * 같은 레코드를 덮어쓸 뿐 선물이 늘지 않는다. 새 사용자는 앞에서 GIFT_SEGMENTS개만 받고,
 * 두 번째 id는 예전에 선물 마디 두 개를 받은 사람의 마디를 선물로 알아보는 데 쓴다.
 */
export const GIFT_SEGMENT_IDS = ["00000000-0000-4000-8000-00000000a001", "00000000-0000-4000-8000-00000000a002"] as const;

export const createGiftSegments = (deps: DomainDeps): Segment[] =>
  GIFT_SEGMENT_IDS.slice(0, GIFT_SEGMENTS).map((id) => ({
    ...createSegment(deps, { source: "gift", pattern: { rarity: "common", patternId: GIFT_PATTERN } }),
    id,
  }));

/**
 * 기록으로 자라는 마디는 하루 하나다. 지운 기록도 그날의 마디를 이미 받았으므로 센다.
 * 예시 기록은 세지 않는다.
 */
export function canAddDailyEntry(
  entries: readonly Entry[],
  today: LocalDate,
): { ok: true } | { ok: false; reason: "already_today" } {
  const done = entries.some((e) => e.localDate === today && !e.isSample);
  return done ? { ok: false, reason: "already_today" } : { ok: true };
}
