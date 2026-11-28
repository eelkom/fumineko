import { MILESTONES, SEGMENT_CM, type Milestone } from "./constants";
import { isActive } from "./records";
import type { Segment } from "./schema";

/** 허리 길이는 저장하지 않고 남아 있는 마디 수에서 파생한다. 지운 마디와 예시 마디는 세지 않는다 */
export const lengthCm = (segments: readonly Segment[]): number => segments.filter((s) => isActive(s) && !s.isSample).length * SEGMENT_CM;

/**
 * 허리에 놓이는 순서(앞이 엉덩이 쪽, 뒤가 머리 쪽). 선물 마디는 처음 받은 마디라 늘 맨 앞이다.
 * 선물 마디는 기기마다 같은 id로 만들어지므로, 다른 기기가 늦게 만든 선물 마디를 받아도 순서가 바뀌지 않게 한다.
 * 나머지는 여러 기기에서 만든 마디도 같은 순서가 되도록 만든 시각, 같으면 id로 정한다.
 */
export function orderSegments(segments: readonly Segment[]): Segment[] {
  const rank = (s: Segment) => (s.source === "gift" ? 0 : 1);
  return segments
    .filter(isActive)
    .sort((a, b) => rank(a) - rank(b) || (a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1));
}

export interface MilestoneProgress {
  next: Milestone | null;
  prevCm: number;
  remainingCm: number;
  /** 지난 목표에서 다음 목표까지 온 비율 0~1 */
  ratio: number;
}

export function milestoneProgress(cm: number): MilestoneProgress {
  const next = MILESTONES.find((m) => m.cm > cm) ?? null;
  const prevCm = MILESTONES.filter((m) => m.cm <= cm).at(-1)?.cm ?? 0;
  if (!next) return { next: null, prevCm, remainingCm: 0, ratio: 1 };
  return { next, prevCm, remainingCm: next.cm - cm, ratio: (cm - prevCm) / (next.cm - prevCm) };
}

export const milestonesCrossed = (beforeCm: number, afterCm: number): Milestone[] =>
  MILESTONES.filter((m) => m.cm > beforeCm && m.cm <= afterCm);
