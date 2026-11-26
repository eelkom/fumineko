import type { DayCell } from "@fumineko/domain";
import { linkColor } from "@/shared/colors";
import styles from "./Report.module.css";

/** 잠자는 눈 두 개. 칸 가운데에 오도록 28 정사각형 안에 16×7 눈을 둔다 */
const SLEEP_BOX = "-6 -10.5 28 28";
export const SLEEP_EYES = "M1.5 1.5q2.75 3.6 5.5 0M9 1.5q2.75 3.6 5.5 0";

/** 칸 그림. 기록한 날은 기분 색, 쉬었던 날은 잠자는 눈, 나머지는 빈 칸이다. 화면 읽기는 칸 이름(useDayLabel)을 읽는다 */
export function DayMark({ cell }: { cell: DayCell }) {
  if (cell.state === "recorded") return <i className={styles.swatch} style={{ background: linkColor(cell.mood) }} aria-hidden="true" />;
  if (cell.state === "rested")
    return (
      <svg className={styles.sleep} viewBox={SLEEP_BOX} aria-hidden="true">
        <path d={SLEEP_EYES} />
      </svg>
    );
  return <i className={styles.blank} aria-hidden="true" />;
}
