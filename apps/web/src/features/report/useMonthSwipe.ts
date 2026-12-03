import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** 이만큼(px) 넘게 옆으로 밀어야 달을 넘긴다. 칸을 누르다 조금 흔들린 것은 넘기지 않는다 */
export const SWIPE_MIN = 48;
/** 옆으로 민 거리가 세로 거리의 이 배수는 되어야 옆으로 민 것으로 본다(마우스로 끌 때) */
const SIDEWAYS_RATIO = 2;
/** 손가락이 이만큼(px) 움직이면 가로로 미는지 세로로 미는지 정한다. 브라우저가 스크롤을 시작하기 전에 정해야 세로를 잠글 수 있다 */
const AXIS_LOCK = 6;

/** 넘길 방향. 오른쪽으로 밀면 지난 달(prev), 왼쪽으로 밀면 다음 달(next) */
export type SwipeDirection = "prev" | "next";

/**
 * 손을 뗀 자리까지 옮긴 거리로 넘길 방향을 정한다. 옆으로 민 거리가 세로의 두 배는 되어야 한다(세로 스크롤과 섞이지 않게).
 * 오른쪽으로 밀면 지난 달(prev), 왼쪽으로 밀면 다음 달(next)이다
 */
export function swipeDirection(dx: number, dy: number): SwipeDirection | null {
  const tooShort = Math.abs(dx) < SWIPE_MIN;
  const mostlyVertical = Math.abs(dx) < Math.abs(dy) * SIDEWAYS_RATIO;
  if (tooShort || mostlyVertical) return null;
  return dx > 0 ? "prev" : "next";
}

/** 손가락이 처음 움직인 방향. 가로로 먼저 움직이면 그 손짓 동안 세로 스크롤을 잠근다 */
export function lockAxis(dx: number, dy: number): "x" | "y" | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

/**
 * 담장 달력을 좌우로 밀어 달을 넘긴다. 넘기는 움직임은 없고 손을 떼면 바로 바뀐다.
 * 터치는 손가락이 가로로 먼저 움직이면 그 손짓 동안 화면이 위아래로 움직이지 않게 막고, 세로로 먼저 움직이면 스크롤로 둔다.
 * 마우스는 끌어서 놓은 거리로 정한다. 밀어서 넘긴 뒤에는 손을 뗀 칸이 눌리지 않게 바로 뒤의 클릭을 막는다(다음 누름이 시작되면 푼다).
 * 반환한 ref를 달력을 감싼 요소에 붙인다. 그 요소에는 `touch-action: pan-y pinch-zoom`이 있어야 가로 손짓이 브라우저 동작으로 가지 않는다
 */
export function useMonthSwipe(go: (to: SwipeDirection) => void) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const goRef = useRef(go);
  const swiped = useRef(false);
  const mouseStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    goRef.current = go;
  });
  useEffect(() => {
    if (!el) return;
    let start: { x: number; y: number } | null = null;
    let axis: "x" | "y" | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null;
      axis = null;
      swiped.current = false;
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start || !t) return;
      axis ??= lockAxis(t.clientX - start.x, t.clientY - start.y);
      // 가로로 미는 동안에는 화면이 위아래로 따라 움직이지 않는다
      if (axis === "x" && e.cancelable) e.preventDefault();
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      const from = start;
      start = null;
      if (!from || !t || axis !== "x") return;
      const dx = t.clientX - from.x;
      if (Math.abs(dx) < SWIPE_MIN) return;
      // 가로 손짓은 위에서 막아 클릭이 따라오지 않으므로 클릭 막기를 세우지 않는다
      goRef.current(dx > 0 ? "prev" : "next");
    };
    const onCancel = () => {
      start = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onCancel);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [el]);
  return {
    ref: setEl,
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !e.isPrimary) return;
      mouseStart.current = { x: e.clientX, y: e.clientY };
      swiped.current = false;
    },
    onPointerUp: (e: PointerEvent) => {
      const from = mouseStart.current;
      mouseStart.current = null;
      if (e.pointerType !== "mouse" || !from) return;
      const to = swipeDirection(e.clientX - from.x, e.clientY - from.y);
      if (!to) return;
      swiped.current = true;
      go(to);
    },
    onClickCapture: (e: MouseEvent) => {
      if (!swiped.current) return;
      swiped.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
