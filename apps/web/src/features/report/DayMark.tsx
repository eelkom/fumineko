import type { DayCell } from "@fumineko/domain";
import { linkColor } from "@/shared/colors";
import styles from "./Report.module.css";

/** 쉬었던 날의 잠자는 눈 두 개(16×7). viewBox를 넓히면 칸 가운데에 놓인다 */
export function SleepEyes({ className, viewBox = "0 0 16 7" }: { className?: string | undefined; viewBox?: string }) {
  return (
    <svg className={className} viewBox={viewBox} aria-hidden="true">
      <path d="M1.5 1.5q2.75 3.6 5.5 0M9 1.5q2.75 3.6 5.5 0" />
    </svg>
  );
}

/** 칸 그림. 기록한 날은 기분 색, 쉬었던 날은 잠자는 눈, 나머지는 빈 칸이다. 화면 읽기는 칸 이름(useDayLabel)을 읽는다 */
export function DayMark({ cell }: { cell: DayCell }) {
  if (cell.state === "recorded") return <i className={styles.swatch} style={{ background: linkColor(cell.mood) }} aria-hidden="true" />;
  // 28 정사각 칸 가운데에 눈을 둔다
  if (cell.state === "rested") return <SleepEyes className={styles.sleep} viewBox="-6 -10.5 28 28" />;
  return <i className={styles.blank} aria-hidden="true" />;
}
