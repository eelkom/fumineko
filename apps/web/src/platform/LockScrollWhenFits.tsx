"use client";

import { useEffect } from "react";

/** 문서가 화면 높이에 들어가는가. 반올림 차이 1px은 들어간 것으로 본다 */
const fitsScreen = (root: HTMLElement): boolean => root.scrollHeight <= root.clientHeight + 1;

/**
 * 앱 빌드에서 내용이 화면에 들어가면 위아래 튕김을 끄고, 넘치면 다시 켠다.
 * 웹뷰는 내용이 짧아도 위아래로 튕겨 스크롤되는 것처럼 보이므로, 들어갈 때는 화면을 고정한다.
 * 내용 높이(기록, 화면 이동)와 화면 높이(키보드, 회전)가 바뀔 때마다 다시 잰다. 그리는 것은 없다
 */
export function LockScrollWhenFits() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      root.style.overscrollBehaviorY = fitsScreen(root) ? "none" : "";
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      root.style.overscrollBehaviorY = "";
    };
  }, []);
  return null;
}
