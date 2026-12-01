import { useEffect, useRef, useState, type RefObject } from "react";
import { PART, partSelector } from "@/entities/pet/parts";

/** 무대에 지금 보이는 마디 범위(번호는 0부터, 꼬리 쪽이 0). 마디가 하나도 안 보이면 null */
export interface StageView {
  first: number;
  last: number;
}

/**
 * 옆으로 밀리는 무대를 지켜본다. 마디 우표의 가운데 자리를 재 두고, 무대를 밀 때마다 지금 보이는 마디 범위와
 * 꼬리 쪽(왼쪽)에 더 있는지를 알려 준다. goTo는 그 마디를 무대 가운데로 데려온다.
 * 자리는 마디 수(count)가 바뀌거나 무대 크기가 바뀔 때만 다시 잰다
 */
export function useStageView(
  scroller: RefObject<HTMLElement | null>,
  count: number,
  reduced: boolean,
) {
  const [view, setView] = useState<StageView | null>(null);
  const [moreLeft, setMoreLeft] = useState(false);
  const centers = useRef<number[]>([]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      const origin = el.getBoundingClientRect().left - el.scrollLeft;
      centers.current = Array.from({ length: count }, (_, k) => {
        const box = el
          .querySelector(partSelector(PART.pattern, k))
          ?.getBoundingClientRect();
        return box ? box.left - origin + box.width / 2 : NaN;
      });
    };
    const update = () => {
      frame = 0;
      const from = el.scrollLeft;
      const to = from + el.clientWidth;
      const shown = centers.current.flatMap((x, k) =>
        x >= from && x <= to ? [k] : [],
      );
      const next = shown.length
        ? { first: shown[0]!, last: shown.at(-1)! }
        : null;
      setView((v) =>
        v?.first === next?.first && v?.last === next?.last ? v : next,
      );
      setMoreLeft(from > 1);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // 크기를 지켜보지 못하는 환경(테스트의 jsdom)에서는 처음 잰 자리만 쓴다
    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            measure();
            onScroll();
          });
    resize?.observe(el);
    measure();
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      resize?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [scroller, count]);

  const goTo = (index: number) => {
    const el = scroller.current;
    const x = centers.current[index];
    if (!el || x === undefined || Number.isNaN(x)) return;
    el.scrollTo({
      left: Math.max(0, x - el.clientWidth / 2),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  return { view, moreLeft, goTo };
}
