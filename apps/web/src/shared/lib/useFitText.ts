"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * 여러 줄 글 상자의 폭을 가장 긴 줄에 맞춘다. CSS는 글이 한 줄을 넘으면 상자를 최대 폭으로 펴서 오른쪽이 비기 때문이다.
 * 최대 폭과 여백이 있는 상자 바로 안에 글만 감싼 인라인 요소를 두고, 돌려주는 ref를 거기에 건다. fitKey(글, 최대 폭을 바꾸는 상태)가 바뀌거나
 * 화면 폭이나 글꼴이 바뀌면 다시 잰다
 */
export function useFitText(fitKey: string): RefObject<HTMLSpanElement | null> {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const inner = text.current;
    const el = inner?.parentElement;
    if (!el || !inner) return;
    const fit = () => {
      el.style.width = "";
      const lines = [...inner.getClientRects()];
      if (lines.length < 2) return;
      const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth, boxSizing } = getComputedStyle(el);
      const frame = boxSizing === "border-box" ? [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce((sum, v) => sum + parseFloat(v), 0) : 0;
      // 소수점 폭을 올림해 잰 줄이 다시 넘어가지 않게 한다
      el.style.width = `${Math.ceil(Math.max(...lines.map((r) => r.width))) + 1 + frame}px`;
    };
    fit();
    let live = true;
    void document.fonts?.ready.then(() => live && fit());
    document.fonts?.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      live = false;
      document.fonts?.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, [fitKey]);
  return text;
}
