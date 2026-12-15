"use client";

import type { Ref } from "react";
import { useFitText } from "@/shared/lib/useFitText";
import styles from "./SpeechBubble.module.css";

/** 말풍선과 후미를 잇는 점 둘. near는 바로 아래 머리 쪽, far는 말풍선이 비켜서 떨어진 머리 쪽으로 벌어지고, none은 사이에 친구가 있어 그리지 않는다 */
export type BubbleDots = "near" | "far" | "none";

/** 후미가 하는 말 한마디. fitKey에는 글이 같아도 최대 폭이 달라지는 상태를 준다 */
export function SpeechBubble({ text, dots = "near", fitKey = "", live, ref }: { text: string; dots?: BubbleDots; fitKey?: string; live?: boolean; ref?: Ref<HTMLParagraphElement> }) {
  const said = useFitText(`${fitKey} ${text}`);
  return (
    <p ref={ref} className={styles.bubble} aria-live={live ? "polite" : undefined}>
      <span ref={said}>{text}</span>
      {dots !== "none" && <Dots far={dots === "far"} />}
    </p>
  );
}

/** 큰 점은 말풍선 쪽, 작은 점은 후미 쪽 */
function Dots({ far }: { far: boolean }) {
  return (
    <svg className={styles.dots} data-far={far ? "" : undefined} width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
      <circle cx={far ? 13 : 8} cy="8" r="4.2" strokeWidth="2" />
      <circle cx={far ? 30 : 16} cy={far ? 15 : 17} r="2.8" strokeWidth="1.6" />
    </svg>
  );
}
