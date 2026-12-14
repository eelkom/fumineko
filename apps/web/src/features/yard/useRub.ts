"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** 문지르기로 보는 손가락 이동 거리(px). 누른 채 이만큼 움직이면 문지른 것이다 */
const RUB_DISTANCE = 60;
/** 골골이 이어지는 시간(ms). 문지르기를 이어 가면 다시 잰다 */
const PURR_MS = 2400;

/**
 * 후미를 문지르기. 누른 채 움직인 거리가 RUB_DISTANCE를 넘으면 골골하고, 한 번 누르는 동안 onRub을 한 번만 부른다.
 * 계속 문지르면 골골만 이어진다. 문지른 뒤 손을 떼며 오는 누르기는 consumeRubbed로 걸러 낸다
 */
export function useRub(onRub: () => void) {
  const [purring, setPurring] = useState(false);
  const [purrKey, setPurrKey] = useState(0);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(0);
  const rubbed = useRef(false);
  useEffect(() => {
    if (!purring) return;
    const timer = setTimeout(() => setPurring(false), PURR_MS);
    return () => clearTimeout(timer);
  }, [purring, purrKey]);
  const stop = () => {
    last.current = null;
  };
  return {
    purring,
    /** 이번 누르기가 문지르기였으면 true를 돌려주고 표시를 지운다 */
    consumeRubbed: () => {
      const was = rubbed.current;
      rubbed.current = false;
      return was;
    },
    handlers: {
      onPointerDown: (e: ReactPointerEvent) => {
        last.current = { x: e.clientX, y: e.clientY };
        moved.current = 0;
        rubbed.current = false;
      },
      onPointerMove: (e: ReactPointerEvent) => {
        if (!last.current) return;
        moved.current += Math.hypot(e.clientX - last.current.x, e.clientY - last.current.y);
        last.current = { x: e.clientX, y: e.clientY };
        if (moved.current < RUB_DISTANCE) return;
        moved.current = 0;
        setPurring(true);
        setPurrKey((k) => k + 1);
        if (rubbed.current) return;
        rubbed.current = true;
        onRub();
      },
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop,
    },
  };
}
