import type { Mood } from "@fumineko/domain";

export type LinkKind = Mood | "focus" | "gift";

/** 마디와 기분 칸의 색. 기분 색, 집중 색, 선물 색을 이 함수 하나가 정한다(값은 토큰 CSS 변수). 캐릭터(pet)와 오늘 화면(today)이 함께 쓴다 */
export function linkColor(kind: LinkKind): string {
  if (kind === "focus") return "var(--color-focus)";
  // 선물 마디는 기록이 아니라 기분 색이 없다. 선물 우표의 크래프트색이라 무대 캡션의 선물 우표와 같다
  if (kind === "gift") return "var(--color-gift)";
  return `var(--color-mood-${kind})`;
}
