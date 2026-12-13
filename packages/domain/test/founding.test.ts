import { describe, expect, it } from "vitest";
import { FOUNDING_DAYS, foundingUntil, isFoundingOpen } from "../src";

describe("AC-10 출시 창립가 기간", () => {
  it("AC-10 출시일부터 14일째까지 창립가이고 15일째부터 정가다(연말을 넘겨도 같다)", () => {
    expect(FOUNDING_DAYS).toBe(14);
    expect(foundingUntil("2026-12-21")).toBe("2027-01-03");
    expect(["2026-12-20", "2026-12-21", "2027-01-03", "2027-01-04"].map((today) => isFoundingOpen(today, "2026-12-21"))).toEqual([false, true, true, false]);
  });

  it("AC-10 출시일이 정해지기 전에는 창립가를 열지 않는다", () => {
    expect(isFoundingOpen("2026-12-21", null)).toBe(false);
  });
});
