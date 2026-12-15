"use client";

import { useEffect, useState } from "react";

/** 골골이 이어지는 시간(ms). 골골하는 동안 다시 쓰다듬으면 다시 잰다 */
const PURR_MS = 2400;

/** 후미의 골골. 무대를 문지르기와 쓰다듬기 아이콘이 같은 골골을 켠다 */
export function usePurr(): { purring: boolean; purr: () => void } {
  /** 이번 골골에서 쓰다듬은 횟수. 0이면 골골하지 않는다 */
  const [strokes, setStrokes] = useState(0);
  useEffect(() => {
    if (strokes === 0) return;
    const timer = setTimeout(() => setStrokes(0), PURR_MS);
    return () => clearTimeout(timer);
  }, [strokes]);
  return { purring: strokes > 0, purr: () => setStrokes((n) => n + 1) };
}
