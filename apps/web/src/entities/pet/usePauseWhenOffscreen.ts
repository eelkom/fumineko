import { useEffect, type RefObject } from "react";

/**
 * 그림이 화면 밖에 있는 동안 data-offscreen을 붙인다. Pet.module.css가 이 표시로 모든 몸짓을 멈춘다.
 * 쉬지 않는 SVG 몸짓은 매 프레임 그림을 다시 그려 스크롤을 무겁게 한다
 */
export function usePauseWhenOffscreen(ref: RefObject<Element | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      // 한 번에 여러 기록이 오면 가장 나중 것이 지금 상태다
      const last = entries.at(-1);
      if (!last) return;
      el.toggleAttribute("data-offscreen", !last.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
}
