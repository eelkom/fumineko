import type { Mood } from "@fumineko/domain";

export type LinkKind = Mood | "focus" | "gift";

/** 마디와 기분 칸의 색. 기분 색, 집중 색, 선물 색을 이 함수 하나가 정한다(값은 토큰 CSS 변수). 캐릭터(pet)와 오늘 화면(today)이 함께 쓴다 */
export function linkColor(kind: LinkKind): string {
  if (kind === "focus") return "var(--color-focus)";
  // 선물 마디는 기록이 아니라 기분 색이 없다. 화면 안 바탕 셋 가운데 쉬는 날 색을 함께 쓴다(확정 디자인 토큰)
  if (kind === "gift") return "var(--color-rest)";
  return `var(--color-mood-${kind})`;
}
