import { describe, expect, it } from "vitest";
import { focusScrollLeft } from "./stageScroll";

const head = { left: 900, right: 960 };
const bubble = { left: 760, right: 940 };

describe("날짜로 갈 때 무대를 밀 자리", () => {
  it("#249 AC-1 그날 마디가 머리에서 멀면 머리와 말풍선이 가장자리 16 안에 남는 데까지만 민다", () => {
    // 무대 폭 343. 머리 오른쪽 960 + 16이 무대 오른쪽 끝이 되는 자리
    expect(focusScrollLeft({ target: { left: 100, right: 135 }, keep: [head, bubble], width: 343, edge: 16 })).toBe(960 + 16 - 343);
  });
  it("그날 마디가 머리 가까이 있으면 그 마디를 가운데로 데려온다", () => {
    expect(focusScrollLeft({ target: { left: 820, right: 854 }, keep: [head, bubble], width: 343, edge: 16 })).toBe(837 - 343 / 2);
  });
  it("가운데로 데려오면 말풍선 왼쪽이 잘릴 만큼 오른쪽이면 말풍선 왼쪽이 가장자리 16 안에 남게 멈춘다", () => {
    expect(focusScrollLeft({ target: { left: 1200, right: 1234 }, keep: [head, bubble], width: 343, edge: 16 })).toBe(760 - 16);
  });
  it("지킬 것이 없으면 가운데로 데려오고 0보다 왼쪽으로 가지 않는다", () => {
    expect(focusScrollLeft({ target: { left: 0, right: 34 }, keep: [], width: 343, edge: 16 })).toBe(0);
  });
});
