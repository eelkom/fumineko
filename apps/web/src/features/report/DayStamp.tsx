import type { DayCell } from "@fumineko/domain";
import { Stamp } from "@/entities/stamp/Stamp";
import styles from "./DayStamp.module.css";

/**
 * 하루 우표. 월간 담장은 정사각(40px, 왼쪽 위 날짜, 아래 무늬), 주간 우표 줄은 가로로 긴 우표(44×28, 왼쪽 날짜, 오른쪽 무늬)다.
 * 날짜 숫자는 CSS로 그린다. 칸 이름("11월 24일 화요일, 좋아")이 숫자를 품어 보이는 글과 이름이 어긋나지 않게 한다
 */
export function DayStamp({ cell, wide = false }: { cell: DayCell; wide?: boolean }) {
  const day = Number(cell.date.slice(8));
  if (cell.state === "recorded" || cell.state === "rested") {
    const kind = cell.state === "recorded" ? cell.mood : "rest";
    return (
      <Stamp kind={kind} size="M" className={wide ? styles.wide : styles.square} markAt={wide ? "end" : "bottom"}>
        <b className={styles.day} data-day={day} />
      </Stamp>
    );
  }
  // 우표가 없는 날은 날짜 숫자만. 월간은 칸 왼쪽 위에 띄우고, 주간은 줄 안에 그대로 둔다
  const tone = cell.state === "today" ? styles.today : styles.plain;
  return <span className={`${tone} ${wide ? styles.inline : styles.floating}`} data-day={day} aria-hidden="true" />;
}
