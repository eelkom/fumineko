import { FOCUS_MIN_TEMP_SEGMENTS, FOCUS_SEC_PER_TEMP_SEGMENT } from "./constants";
import type { DomainDeps } from "./deps";
import { toLocalDate } from "./localDate";
import { newMeta, touch } from "./records";
import type { TimerSession } from "./schema";

/** 집중을 시작할 때 늘어나는 임시 마디 수(연속값). 영구 마디가 아니다. */
export const focusMaxTempSegments = (plannedSec: number): number =>
  Math.max(FOCUS_MIN_TEMP_SEGMENTS, plannedSec / FOCUS_SEC_PER_TEMP_SEGMENT);

/** 지난 시간만큼 줄어든 임시 마디 수. 경과는 실제 시각 차로 넣는다. */
export function focusTempSegments(plannedSec: number, elapsedSec: number): number {
  const remain = Math.min(1, Math.max(0, 1 - elapsedSec / plannedSec));
  return focusMaxTempSegments(plannedSec) * remain;
}

export function startTimer(deps: DomainDeps, plannedSec: number): TimerSession {
  const meta = newMeta(deps);
  return { ...meta, plannedSec, startedAt: meta.createdAt, status: "running" };
}

/** 끝까지 했으면 completed, 멈췄으면 abandoned. 영구 마디는 completed일 때만 호출하는 쪽에서 만든다. */
export function endTimer(session: TimerSession, status: "completed" | "abandoned", now: Date): TimerSession {
  return touch(session, { status, endedAt: now.toISOString(), endedLocalDate: toLocalDate(now) }, now);
}
