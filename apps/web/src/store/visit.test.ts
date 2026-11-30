import { describe, expect, it } from "vitest";
import { daysSinceFirst } from "./visit";

const gift = (createdAt: Date, extra = {}) =>
  ({ id: "g", source: "gift", createdAt: createdAt.toISOString(), updatedAt: createdAt.toISOString(), isSample: false, ...extra }) as never;

describe("AC-3 첫 방문 뒤 지난 날수", () => {
  const first = new Date(2026, 10, 24, 23, 50);
  it("AC-3 첫 방문 날은 0, 다음 날은 1, 일주일 뒤는 7이다(자정을 넘겨도 로컬 날짜로 센다)", () => {
    expect(daysSinceFirst([gift(first)], "2026-11-24")).toBe(0);
    expect(daysSinceFirst([gift(first)], "2026-11-25")).toBe(1);
    expect(daysSinceFirst([gift(first)], "2026-12-01")).toBe(7);
  });

  it("AC-3 선물이 둘이거나 선물이 없으면 가장 이른 선물, 없으면 0이다", () => {
    expect(daysSinceFirst([gift(new Date(2026, 10, 26)), gift(first)], "2026-11-27")).toBe(3);
    expect(daysSinceFirst([], "2026-11-27")).toBe(0);
  });

  it("AC-3 지운 선물과 예시는 첫 방문으로 보지 않고, 날수는 음수가 되지 않는다", () => {
    expect(daysSinceFirst([gift(first, { deletedAt: first.toISOString() })], "2026-11-27")).toBe(0);
    expect(daysSinceFirst([gift(first, { isSample: true })], "2026-11-27")).toBe(0);
    expect(daysSinceFirst([gift(first)], "2026-11-20")).toBe(0);
  });
});
