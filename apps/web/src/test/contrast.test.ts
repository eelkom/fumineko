import { ColorBg, ColorCream, ColorFill, ColorInk, ColorInk2, ColorInk3, ColorRest } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";

/** WCAG 2 상대 휘도와 대비 비율 */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("AC-4 토큰 글자색 대비", () => {
  it.each([
    ["ink / bg", ColorInk, ColorBg],
    ["ink-2 / bg", ColorInk2, ColorBg],
    ["ink-3 / bg", ColorInk3, ColorBg],
    ["ink / fill", ColorInk, ColorFill],
    ["ink-2 / fill", ColorInk2, ColorFill],
    ["ink-3 / fill", ColorInk3, ColorFill],
    ["ink / cream (쪽지·담장)", ColorInk, ColorCream],
    ["ink-2 / cream", ColorInk2, ColorCream],
    ["ink-3 / cream (눈썹 라벨)", ColorInk3, ColorCream],
    ["ink / rest (쉬는 날 날짜)", ColorInk, ColorRest],
    ["bg / ink (주 버튼·선택한 버튼)", ColorBg, ColorInk],
  ])("AC-4 %s 는 본문 대비 4.5:1 이상이다", (_, text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});
