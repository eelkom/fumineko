import { describe, expect, it } from "vitest";
import { nextScrollState, SCROLL_THRESHOLD, TOP_ZONE, type ScrollState } from "./useReadingDown";

const maxY = 2000;
const shown: ScrollState = { hidden: false, anchor: 300 };
const hiddenAt: ScrollState = { hidden: true, anchor: 800 };
const byUser = true;

describe("아래로 읽는 중 판정", () => {
  it("AC-2 보이는 동안 가장 위에서 문턱만큼 아래로 내리면 숨는다", () => {
    expect(nextScrollState(shown, { y: 300 + SCROLL_THRESHOLD, maxY, byUser })).toEqual({ hidden: true, anchor: 300 + SCROLL_THRESHOLD });
  });

  it("AC-2 숨은 동안 가장 아래에서 문턱만큼 위로 올리면 보인다", () => {
    expect(nextScrollState(hiddenAt, { y: 800 - SCROLL_THRESHOLD, maxY, byUser })).toEqual({ hidden: false, anchor: 800 - SCROLL_THRESHOLD });
  });

  it("AC-2 문턱보다 작은 흔들림에는 바뀌지 않는다", () => {
    expect(nextScrollState(shown, { y: 300 + SCROLL_THRESHOLD - 1, maxY, byUser })).toBe(shown);
    expect(nextScrollState(hiddenAt, { y: 800 - SCROLL_THRESHOLD + 1, maxY, byUser })).toBe(hiddenAt);
  });

  it("AC-2 같은 쪽으로 더 가면 기준점이 따라가 되돌림을 그 지점부터 잰다", () => {
    const deeper = nextScrollState(hiddenAt, { y: 1200, maxY, byUser });
    expect(deeper).toEqual({ hidden: true, anchor: 1200 });
    expect(nextScrollState(deeper, { y: 1200 - SCROLL_THRESHOLD + 1, maxY, byUser }).hidden).toBe(true);
    const higher = nextScrollState(shown, { y: 100, maxY, byUser });
    expect(higher).toEqual({ hidden: false, anchor: 100 });
  });

  it("AC-4 맨 위 근처에서는 숨어 있어도 보인다", () => {
    expect(nextScrollState(hiddenAt, { y: TOP_ZONE, maxY, byUser })).toEqual({
      hidden: false,
      anchor: TOP_ZONE,
    });
    expect(nextScrollState(shown, { y: TOP_ZONE, maxY, byUser }).hidden).toBe(false);
  });

  it("AC-4 0보다 위나 끝보다 아래로 튕긴 값으로는 상태가 바뀌지 않는다", () => {
    expect(nextScrollState(hiddenAt, { y: maxY + 40, maxY, byUser })).toBe(hiddenAt);
    expect(nextScrollState(hiddenAt, { y: -30, maxY, byUser })).toBe(hiddenAt);
    expect(nextScrollState(shown, { y: maxY + 40, maxY, byUser })).toBe(shown);
  });

  it("앱이 스스로 옮긴 스크롤은 숨김을 바꾸지 않고 기준점만 옮긴다", () => {
    expect(nextScrollState(shown, { y: 900, maxY, byUser: false })).toEqual({ hidden: false, anchor: 900 });
    expect(nextScrollState(hiddenAt, { y: 200, maxY, byUser: false })).toEqual({ hidden: true, anchor: 200 });
    expect(nextScrollState(hiddenAt, { y: TOP_ZONE, maxY, byUser: false }).hidden).toBe(false);
  });
});
