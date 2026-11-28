import { describe, expect, it } from "vitest";
import { skyAt } from "./sky";

const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m);

describe("후미가 사는 골목의 하늘", () => {
  it.each([
    [at(4, 59), "night"],
    [at(5), "morning"],
    [at(8, 59), "morning"],
    [at(9), "day"],
    [at(16, 59), "day"],
    [at(17), "dusk"],
    [at(19, 29), "dusk"],
    [at(19, 30), "night"],
    [at(0), "night"],
  ] as const)("AC-1 기기 로컬 시각 %s는 %s 하늘이다", (date, sky) => {
    expect(skyAt(date)).toBe(sky);
  });
});
