"use client";

import { useState, type ReactNode } from "react";
import styles from "../Pet.module.css";

/**
 * 표정 하나를 감싸는 묶음. 화면에 들어온 뒤 표정이 한 번이라도 바뀌면 그때부터 새 얼굴마다 motion.duration.face 동안 나타난다.
 * 화면에 처음 들어올 때는 움직이지 않고 바로 보인다. 쪽지 페이지처럼 서버에서 그리는 얼굴도 쓰므로 상태는 여기에만 둔다
 */
export function FaceChange({ expression, children }: { expression: string; children: ReactNode }) {
  const [seen, setSeen] = useState({ last: expression, changed: false });
  // 표정이 바뀐 것을 그리는 동안 알아챈다(이펙트 없이 이전 값과 비교)
  if (seen.last !== expression) setSeen({ last: expression, changed: true });
  return (
    // 표정마다 새로 그려 나타나는 움직임이 다시 돈다
    <g key={expression} className={seen.changed || seen.last !== expression ? styles.face : undefined} data-expression={expression}>
      {children}
    </g>
  );
}
