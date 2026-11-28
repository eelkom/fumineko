import { isActive, isBigMilestone, lengthCm, milestonesCrossed, orderSegments, type Milestone, type Segment } from "@fumineko/domain";
import { useState } from "react";

export interface GrowthEvent {
  /** 같은 마디로 두 번 반응하지 않도록 붙이는 순번 */
  seq: number;
  /** 새로 생긴 마디 중 허리 끝(가장 최근)의 것 */
  segment: Segment;
  grewCm: number;
  lengthCm: number;
  /** 이번에 넘은 목표. 여러 개면 마지막 것을 축하한다 */
  crossed: Milestone[];
}

/** 마디 목록이 바뀐 뒤 새로 생긴 마디가 있으면 반응할 거리를 만든다. 없으면 null */
export function growthEvent(before: readonly Segment[], after: readonly Segment[], seq: number): GrowthEvent | null {
  const known = new Set(before.filter(isActive).map((s) => s.id));
  // 예시 마디는 자란 것이 아니다(다시 보기로 더해져도 반응하지 않는다)
  const added = orderSegments(after).filter((s) => !known.has(s.id) && !s.isSample);
  const segment = added.at(-1);
  if (!segment) return null;
  const beforeCm = lengthCm(before);
  const afterCm = lengthCm(after);
  return { seq, segment, grewCm: afterCm - beforeCm, lengthCm: afterCm, crossed: milestonesCrossed(beforeCm, afterCm) };
}

/**
 * 화면이 이미 그려진 뒤 마디가 늘면 그 사건을 하나 돌려준다. 처음 읽어 온 마디에는 반응하지 않는다.
 * 다른 탭에서 기록해 늘어난 것도 같은 사건이다.
 */
export function useGrowthEvent(segments: readonly Segment[]): GrowthEvent | null {
  // 이전 목록과 비교해 렌더 중에 사건을 맞춘다(React 권장: props가 바뀔 때 state 맞추기). effect를 거치면 한 번 더 그린다
  const [state, setState] = useState<{ prev: readonly Segment[]; event: GrowthEvent | null }>({ prev: segments, event: null });
  if (state.prev !== segments) {
    const next = growthEvent(state.prev, segments, (state.event?.seq ?? 0) + 1);
    setState({ prev: segments, event: next ?? state.event });
  }
  return state.event;
}

/**
 * 이 탭에서 막 기록해 생긴 사건만 알린다(다른 탭의 기록은 그 탭에서 이미 알렸다).
 * 이번에 넘은 목표 가운데 마지막 작은 목표는 쪽지 아래 한 줄로, 마지막 큰 목표는 축하 창으로 알린다.
 */
export function growthNotice(event: GrowthEvent | null, lastAddedSegmentId: string | null) {
  const mine = event !== null && event.segment.id === lastAddedSegmentId ? event : null;
  return {
    mine,
    small: mine?.crossed.filter((m) => !isBigMilestone(m)).at(-1) ?? null,
    big: mine?.crossed.filter(isBigMilestone).at(-1) ?? null,
  };
}
