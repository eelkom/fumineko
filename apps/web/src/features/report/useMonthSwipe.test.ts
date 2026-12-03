import { describe, expect, it } from "vitest";
import { lockAxis, swipeDirection } from "./useMonthSwipe";

// 엄지로 한 번 쓸어 넘기는 거리(48px 남짓)부터 넘기고, 옆으로 민 거리가 세로의 두 배는 되어야 한다(이슈 #297)
describe("달력 밀기 방향", () => {
  it("AC-2 오른쪽으로 밀면 지난 달, 왼쪽으로 밀면 다음 달이다", () => {
    expect(swipeDirection(60, 5)).toBe("prev");
    expect(swipeDirection(-60, -5)).toBe("next");
    expect(swipeDirection(48, 0)).toBe("prev");
  });
  it("AC-3 조금 흔들리거나 세로로 미는 것은 넘기지 않는다", () => {
    expect(swipeDirection(47, 0)).toBeNull();
    expect(swipeDirection(80, 60)).toBeNull();
    expect(swipeDirection(0, -200)).toBeNull();
  });
});

describe("손가락 방향 잠그기", () => {
  it("AC-3 처음 6px 안에서 가로로 더 움직이면 가로로 잠가 세로 스크롤을 막고, 세로로 더 움직이면 스크롤로 둔다", () => {
    expect(lockAxis(3, 2)).toBeNull();
    expect(lockAxis(8, 5)).toBe("x");
    expect(lockAxis(-7, 3)).toBe("x");
    expect(lockAxis(4, -9)).toBe("y");
  });
});
