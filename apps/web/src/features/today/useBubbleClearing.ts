import { useEffect, type RefObject } from "react";

/** 말풍선 둘레에서 비우는 폭. 하늘 그림(해, 달, 별, 구름)이 이 안에 들어오지 않는다 */
export const BUBBLE_CLEARING = 12;

/**
 * 뒤의 골목 그림(layer) 하늘에서 말풍선과 꼬리 둘레 BUBBLE_CLEARING을 비운다.
 * 말풍선은 무대 스크롤 안에 있고 골목은 무대 뒤에 고정되어 있어, 말풍선 자리를 재어 골목이 비우는 사각형(CSS 변수, layer 기준 px)을 옮긴다.
 * 무대를 밀거나, 크기가 바뀌거나, 말이 바뀌어 말풍선 크기가 바뀔 때마다 다시 잰다.
 * 오늘 무대는 말풍선을 늘 그리므로 마운트 때 세 요소가 모두 있다고 본다
 */
export function useBubbleClearing(layer: RefObject<HTMLElement | null>, bubble: RefObject<HTMLElement | null>, scroller: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = layer.current;
    const b = bubble.current;
    const s = scroller.current;
    if (!el || !b || !s) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const origin = el.getBoundingClientRect();
      const rects = [b, b.querySelector("svg")].flatMap((n) => (n ? [n.getBoundingClientRect()] : []));
      const left = Math.min(...rects.map((r) => r.left)) - origin.left - BUBBLE_CLEARING;
      const top = Math.min(...rects.map((r) => r.top)) - origin.top - BUBBLE_CLEARING;
      const right = Math.max(...rects.map((r) => r.right)) - origin.left + BUBBLE_CLEARING;
      const bottom = Math.max(...rects.map((r) => r.bottom)) - origin.top + BUBBLE_CLEARING;
      el.style.setProperty("--clear-x", `${left.toFixed(1)}px`);
      el.style.setProperty("--clear-y", `${top.toFixed(1)}px`);
      el.style.setProperty("--clear-w", `${(right - left).toFixed(1)}px`);
      el.style.setProperty("--clear-h", `${(bottom - top).toFixed(1)}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    s.addEventListener("scroll", schedule, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    ro?.observe(b);
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      s.removeEventListener("scroll", schedule);
      ro?.disconnect();
    };
  }, [layer, bubble, scroller]);
}
