import { GIFT_PATTERN, GIFT_SEGMENTS, NOTE_MAX, type Mood } from "./constants";
import type { DomainDeps } from "./deps";
import { toLocalDate, type LocalDate } from "./localDate";
import { newMeta } from "./records";
import { rollPattern, type Pattern } from "./reward";
import type { Entry, Segment, SegmentSource } from "./schema";

/** 시계를 한 번만 읽어 createdAt과 날짜가 자정 경계에서 어긋나지 않게 한다. */
const atOnce = (deps: DomainDeps) => {
  const at = deps.now();
  return { meta: newMeta({ uuid: deps.uuid, now: () => at }), localDate: toLocalDate(at) };
};

export function createEntry(deps: DomainDeps, input: { mood: Mood; note?: string }): Entry {
  const note = (input.note ?? "").trim().slice(0, NOTE_MAX);
  const { meta, localDate } = atOnce(deps);
  return {
    ...meta,
    localDate,
    mood: input.mood,
    ...(note ? { note } : {}),
  };
}

export function createSegment(
  deps: DomainDeps,
  input: { source: SegmentSource; refId?: string; mood?: Mood; pattern?: Pattern },
): Segment {
  const { rarity, patternId } = input.pattern ?? rollPattern(deps.random, input.mood);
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

/** 처음 열었을 때 받는 선물 마디 */
export const createGiftSegments = (deps: DomainDeps): Segment[] =>
  Array.from({ length: GIFT_SEGMENTS }, () =>
    createSegment(deps, { source: "gift", pattern: { rarity: "common", patternId: GIFT_PATTERN } }),
  );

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
