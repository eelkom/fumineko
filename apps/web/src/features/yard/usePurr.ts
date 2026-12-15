"use client";

import { useBriefCount } from "./useBriefCount";

/** 골골이 이어지는 시간(ms). 골골하는 동안 다시 쓰다듬으면 다시 잰다 */
const PURR_MS = 2400;

/** 후미의 골골. 무대를 문지르기와 쓰다듬기 아이콘이 같은 골골을 켠다 */
export function usePurr(): { purring: boolean; purr: () => void } {
  const [strokes, purr] = useBriefCount(PURR_MS);
  return { purring: strokes > 0, purr };
}
