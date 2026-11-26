import { MOOD_PATTERNS, type DayCell } from "@fumineko/domain";
import { FRAME } from "@fumineko/pet-geometry";
import { Motif } from "@/features/pet/art";
import { linkColor } from "@/shared/colors";
import styles from "./DayStamp.module.css";

/** 하루 우표. 월간 담장과 주간 우표 줄이 함께 쓴다. 날짜 숫자는 CSS로 그린다. 칸 이름("11월 24일 화요일, 좋아")이 숫자를 품어 보이는 글과 이름이 어긋나지 않게 한다 */
export function DayStamp({ cell }: { cell: DayCell }) {
  const day = Number(cell.date.slice(8));
  if (cell.state === "recorded")
    return (
      <span className={styles.stamp} style={{ background: linkColor(cell.mood) }} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox={`0 ${FRAME.bodyY - 7} 40 40`}>
          <Motif patternId={MOOD_PATTERNS[cell.mood]} ink="#fff" />
        </svg>
      </span>
    );
  if (cell.state === "rested")
    return (
      <span className={styles.rest} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox="0 0 22 17">
          <path d="M13.5 3.2 A6 6 0 1 0 15.6 14 A4.6 4.6 0 1 1 13.5 3.2 Z" />
        </svg>
      </span>
    );
  return (
    <span className={cell.state === "today" ? styles.today : styles.plain} data-day={day} aria-hidden="true" />
  );
}
