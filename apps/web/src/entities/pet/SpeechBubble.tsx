"use client";

import type { Ref } from "react";
import { useFitText } from "@/shared/lib/useFitText";
import styles from "./SpeechBubble.module.css";

/** 꼬리. mouth는 바로 아래 후미의 입 쪽, reach는 말풍선이 비켜서 떨어진 머리 쪽으로 길게, none은 사이에 친구가 있어 그리지 않는다 */
export type BubbleTail = "mouth" | "reach" | "none";

/** 후미가 하는 말 한마디. fitKey에는 글이 같아도 최대 폭이 달라지는 상태를 준다 */
export function SpeechBubble({ text, tail = "mouth", fitKey = "", live, ref }: { text: string; tail?: BubbleTail; fitKey?: string; live?: boolean; ref?: Ref<HTMLParagraphElement> }) {
  const said = useFitText(`${fitKey} ${text}`);
  return (
    <p ref={ref} className={styles.bubble} aria-live={live ? "polite" : undefined}>
      <span ref={said}>{text}</span>
      {tail !== "none" && <Tail reach={tail === "reach"} />}
    </p>
  );
}

/** 밑동이 말풍선 테두리를 덮어 한 선으로 잇는다 */
function Tail({ reach }: { reach: boolean }) {
  return (
    <svg className={styles.tail} data-reach={reach ? "" : undefined} width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
      <path d={reach ? "M3 0 L38 17 L13 0" : "M3 0 L19 18.5 L13 0"} />
      <rect x="3.6" y="-0.6" width="8.8" height="3.2" />
    </svg>
  );
}
