import { ColorBg, ColorBrown, ColorCream, ColorGift, ColorInk, ColorInk2, ColorInk3, ColorPrimary, ColorPrimaryInk, ColorRest, ColorRestStamp, ColorWallInk } from "@fumineko/tokens";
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
    ["ink / cream (쪽지·담장)", ColorInk, ColorCream],
    ["ink-2 / cream", ColorInk2, ColorCream],
    ["ink-3 / cream (눈썹 라벨)", ColorInk3, ColorCream],
    ["ink / rest (쉬는 날 날짜)", ColorInk, ColorRest],
    ["wall-ink / bg (담장 선 아래 요일)", ColorWallInk, ColorBg],
    ["brown / bg (오늘 날짜 숫자)", ColorBrown, ColorBg],
    ["primary-ink / primary (주 버튼과 선택한 버튼의 갈색 면)", ColorPrimaryInk, ColorPrimary],
  ])("AC-4 %s 는 본문 대비 4.5:1 이상이다", (_, text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("시각 B안 토큰", () => {
  // 이슈가 정한 값을 그대로 고정한다. 토큰을 바꾸면 이 기대도 함께 바꾼다
  it("AC-1 바탕은 종이색, 면과 선은 갈색 별칭이고 선물과 쉼 우표색이 있다", () => {
    const upper = (hex: string) => hex.toUpperCase();
    expect(upper(ColorBg)).toBe("#FCFAF6");
    expect(ColorPrimary).toBe(ColorBrown);
    expect(upper(ColorBrown)).toBe("#3A1D0E");
    expect([upper(ColorGift), upper(ColorRestStamp)]).toEqual(["#D3B08A", "#CDBDA4"]);
  });
});
