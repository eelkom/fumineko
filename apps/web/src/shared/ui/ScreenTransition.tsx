import { ViewTransition, type ReactNode } from "react";
import { SCREEN_MOTION } from "@/shared/lib/screenMotion";
import styles from "./ScreenTransition.module.css";

/**
 * 화면을 옮길 때 나가고 들어오는 모션(디자인 기준 9절 패턴 1, 6). 화면마다 page에서 내용을 감싼다(레이아웃은 남아 있어 모션이 없다).
 * 링크가 단 전환 종류(SCREEN_MOTION)로 고른다: 탭 사이는 흐려지며 아래에서 올라오고, 화면 이동으로 여는 화면은 오른쪽에서 밀려 들어오고 뒤로는 반대로 나간다.
 * 종류가 없는 전환(브라우저 뒤로, 새로 고침)은 움직이지 않는다. 모션 모양은 globals.css의 ::view-transition 규칙이다.
 */
export function ScreenTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ [SCREEN_MOTION.tab]: "tab-in", [SCREEN_MOTION.push]: "push-in", [SCREEN_MOTION.back]: "back-in", default: "none" }}
      exit={{ [SCREEN_MOTION.tab]: "tab-out", [SCREEN_MOTION.push]: "push-out", [SCREEN_MOTION.back]: "back-out", default: "none" }}
      default="none">
      <div className={styles.screen}>{children}</div>
    </ViewTransition>
  );
}
