import { useEffect, useRef, useState } from "react";
import { inNativeShell } from "@/platform/shell";

/** 이만큼 같은 쪽으로 움직여야 숨김이 바뀐다. 손가락 떨림이나 관성 끝의 작은 되돌림에는 바뀌지 않는다 */
export const SCROLL_THRESHOLD = 12;
/** 맨 위에서 이 거리 안이면 늘 보인다 */
export const TOP_ZONE = 56;
/** 손을 뗀 뒤 스크롤이 이만큼(ms) 멎으면 관성이 끝난 것으로 본다 */
export const MOMENTUM_IDLE_MS = 150;

export type ScrollState = { hidden: boolean; anchor: number };
/** byUser: 손가락으로 밀었거나 그 관성으로 움직였는가. 움직이지 않은 탭은 손가락 스크롤이 아니다. 앱이 스스로 옮긴 스크롤(기분을 고른 뒤 버튼 보이기 등)이면 거짓이다 */
export type ScrollPoint = { y: number; maxY: number; byUser: boolean };

/**
 * 스크롤 위치 하나를 받아 다음 숨김 상태를 정한다. anchor는 지금 방향으로 가장 멀리 간 위치다.
 * 숨어 있으면 가장 아래, 보이면 가장 위를 기억하고, 거기서 반대쪽으로 문턱만큼 움직이면 바뀐다.
 * 아이폰의 고무줄 튕김 구간(0보다 위, 끝보다 아래)은 손을 놓으면 되돌아오는 움직임이라 보지 않는다.
 * 앱이 스스로 옮긴 스크롤은 숨김을 바꾸지 않고 기준점만 옮긴다.
 */
export function nextScrollState(prev: ScrollState, { y, maxY, byUser }: ScrollPoint): ScrollState {
  if (y < 0 || y > maxY) return prev;
  if (y <= TOP_ZONE) return { hidden: false, anchor: y };
  if (!byUser) return { hidden: prev.hidden, anchor: y };
  if (prev.hidden) {
    if (y > prev.anchor) return { hidden: true, anchor: y };
    return prev.anchor - y >= SCROLL_THRESHOLD ? { hidden: false, anchor: y } : prev;
  }
  if (y < prev.anchor) return { hidden: false, anchor: y };
  return y - prev.anchor >= SCROLL_THRESHOLD ? { hidden: true, anchor: y } : prev;
}

/**
 * 손가락으로 아래로 읽어 내려가는 중이면 참, 위로 올리거나 맨 위면 거짓이다. resetKey(화면 주소)가 바뀌면 거짓으로 돌아간다.
 * 내비를 실제로 비킬지는 이 값이 아니라 CSS가 정한다(휴대폰 브라우저만).
 * active가 거짓(내비가 없는 화면)이면 스크롤을 듣지 않는다.
 * 스크롤 위치는 ref에 두고 한 프레임에 한 번만 계산하며, 숨김이 바뀔 때만 다시 그린다.
 * 모바일 앱(Capacitor) 웹뷰는 브라우저 모드에 터치 화면이라 CSS로 가를 수 없어 여기서 아예 듣지 않는다.
 */
export function useReadingDown(resetKey: string, active: boolean): boolean {
  const [hidden, setHidden] = useState(false);
  const [shownFor, setShownFor] = useState(resetKey);
  const state = useRef<ScrollState>({ hidden: false, anchor: 0 });
  if (shownFor !== resetKey) {
    setShownFor(resetKey);
    setHidden(false);
  }

  useEffect(() => {
    if (!active || inNativeShell()) return;
    state.current = { hidden: false, anchor: window.scrollY };
    let frame = 0;
    let touching = false;
    // 이번 터치에서 손가락이 실제로 움직였는가. 기분 버튼을 탭한 직후 앱이 내리는 스크롤을 손가락 스크롤로 치지 않는다
    let moved = false;
    let momentum = false;
    let momentumTimer: ReturnType<typeof setTimeout> | undefined;
    const measure = () => {
      frame = 0;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const isFingerScroll = (touching && moved) || momentum;
      const next = nextScrollState(state.current, { y: window.scrollY, maxY, byUser: isFingerScroll });
      if (next.hidden !== state.current.hidden) setHidden(next.hidden);
      state.current = next;
    };
    // 손을 뗀 뒤 스크롤이 멎을 때까지를 관성으로 본다. 스크롤이 올 때마다 다시 잰다
    const armMomentum = () => {
      clearTimeout(momentumTimer);
      momentum = true;
      momentumTimer = setTimeout(() => (momentum = false), MOMENTUM_IDLE_MS);
    };
    const onScroll = () => {
      if (momentum) armMomentum();
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    const onTouchStart = () => {
      touching = true;
      moved = false;
      momentum = false;
      clearTimeout(momentumTimer);
    };
    const onTouchMove = () => {
      moved = true;
    };
    const onTouchEnd = () => {
      touching = false;
      if (moved) armMomentum();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      if (frame !== 0) cancelAnimationFrame(frame);
      clearTimeout(momentumTimer);
    };
  }, [resetKey, active]);

  return hidden;
}
