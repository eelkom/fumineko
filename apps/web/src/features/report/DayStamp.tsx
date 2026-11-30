import { MOOD_PATTERNS, type DayCell } from "@fumineko/domain";
import { FRAME } from "@fumineko/pet-geometry";
import { Motif } from "@/entities/pet/art";
import { linkColor } from "@/shared/lib/colors";
import styles from "./DayStamp.module.css";

/**
 * 하루 우표. 월간 담장은 정사각(40px), 주간 우표 줄은 가로로 긴 우표(44×28, 왼쪽 날짜, 오른쪽 무늬)를 쓴다. 날짜 숫자는 CSS로 그린다. 칸 이름("11월 24일 화요일, 좋아")이 숫자를 품어 보이는 글과 이름이 어긋나지 않게 한다 */
export function DayStamp({ cell, wide = false }: { cell: DayCell; wide?: boolean }) {
  const day = Number(cell.date.slice(8));
  const shape = wide ? styles.wide : "";
  if (cell.state === "recorded")
    return (
      <span className={`${styles.stamp} ${shape}`} style={{ background: linkColor(cell.mood) }} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox={`0 ${FRAME.bodyY - 7} 40 40`}>
          <Motif patternId={MOOD_PATTERNS[cell.mood]} ink="#fff" />
        </svg>
      </span>
    );
  if (cell.state === "rested")
    return (
      <span className={`${styles.rest} ${shape}`} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox="0 0 22 17">
          <path d="M13.5 3.2 A6 6 0 1 0 15.6 14 A4.6 4.6 0 1 1 13.5 3.2 Z" />
        </svg>
      </span>
    );
  return (
    <span className={`${cell.state === "today" ? styles.today : styles.plain} ${shape}`} data-day={day} aria-hidden="true" />
  );
}
