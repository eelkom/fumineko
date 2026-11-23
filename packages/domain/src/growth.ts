import { MILESTONES, SEGMENT_CM, type Milestone } from "./constants";
import { isActive } from "./records";
import type { Segment } from "./schema";

/** 허리 길이는 저장하지 않고 남아 있는 마디 수에서 파생한다. */
export const lengthCm = (segments: readonly Segment[]): number => segments.filter(isActive).length * SEGMENT_CM;

/** 허리에 놓이는 순서. 여러 기기에서 만든 마디도 같은 순서가 되도록 만든 시각, 같으면 id로 정한다. */
export function orderSegments(segments: readonly Segment[]): Segment[] {
  return segments
    .filter(isActive)
    .sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1));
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
