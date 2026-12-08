import type { DayCell } from "@fumineko/domain";
import { Stamp, type StampFace } from "@/entities/stamp/Stamp";
import styles from "./DayStamp.module.css";

/** 칸 상태마다 붙는 우표. 후미가 오기 전 날은 우표가 없다 */
function faceOf(cell: DayCell): StampFace | null {
  if (cell.state === "recorded") return cell.mood;
  if (cell.state === "rested") return "rest";
  if (cell.state === "future" || cell.state === "today") return "empty";
  return null;
}

/** 날짜 숫자 색: 오늘(기록했거나 쉬었어도)은 굵은 숫자와 짧은 갈색 막대, 다가올 날과 후미가 오기 전 날은 흐리게 */
function toneOf(cell: DayCell, isToday: boolean) {
  if (isToday) return "today";
  if (cell.state === "future" || cell.state === "before") return "faint";
  return "past";
}

/**
 * 담장 달력의 하루 칸. 날짜 숫자 아래 가운데에 그날 우표가 놓인다(위젯 큰 달력과 같은 그림).
 * 기록한 날은 기분 우표, 쉰 날은 달 우표, 다가올 날과 기록 전 오늘은 빈 우표 틀, 후미가 오기 전 날은 흐린 숫자만 있다.
 * 오늘은 우표와 상관없이 숫자를 굵게 쓰고 그 아래에 짧은 갈색 막대를 둔다.
 * 날짜 숫자는 CSS로 그린다. 칸 이름("11월 24일 화요일, 좋아")이 숫자를 품어 보이는 글과 이름이 어긋나지 않게 한다
 */
export function DayStamp({ cell, isToday = false }: { cell: DayCell; /** 오늘 칸인가. 기록했거나 쉰 오늘도 참이다(cell.state가 "today"인 것은 기록 전 오늘뿐) */ isToday?: boolean }) {
  const face = faceOf(cell);
  const tone = toneOf(cell, isToday);
  return (
    <span className={styles.cell}>
      <b className={styles.day} data-tone={tone} data-day={Number(cell.date.slice(8))} />
      {face !== null && <Stamp kind={face} size="M" className={styles.stamp} />}
    </span>
  );
}
