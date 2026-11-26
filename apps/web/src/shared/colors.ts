import type { Mood } from "@fumineko/domain";

export type LinkKind = Mood | "focus" | "gift";

/** 마디와 기분 칸의 색. 기분 색, 집중 색, 선물 색을 이 함수 하나가 정한다(값은 토큰 CSS 변수). 캐릭터(pet)와 오늘 화면(today)이 함께 쓴다 */
export function linkColor(kind: LinkKind): string {
  if (kind === "focus") return "var(--color-focus)";
  if (kind === "gift") return "var(--color-gift)";
  return `var(--color-mood-${kind})`;
}
