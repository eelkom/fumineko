import { describe, expect, it } from "vitest";
import { entryCreatedProps, milestonesReachedProps } from "../src";
import { entry, segment } from "./fixtures";

describe("활성화 이벤트 속성", () => {
  it("AC-3 기록한 날 수와 연속은 예시 기록과 지운 기록을 빼고 센다", () => {
    const today = entry("2026-11-26", { note: "산책" });
    const entries = [
      entry("2026-11-20", { isSample: true }),
      entry("2026-11-24", { deletedAt: "2026-11-24T10:00:00.000Z" }),
      entry("2026-11-25"),
      today,
    ];
    expect(entryCreatedProps(entries, today, "2026-11-26")).toEqual({ recorded_days: 2, streak: 2, has_note: true });
  });

  it("AC-3 예시 기록이면 이벤트를 남기지 않는다", () => {
    const sample = entry("2026-11-26", { isSample: true });
    expect(entryCreatedProps([sample], sample, "2026-11-26")).toBeNull();
  });

  it("빈칸뿐인 한 줄은 한 줄이 없는 것으로 본다", () => {
    const blank = entry("2026-11-26", { note: "  " });
    expect(entryCreatedProps([blank], blank, "2026-11-26")?.has_note).toBe(false);
  });

  it("넘은 목표마다 하나씩, 예시 마디는 길이에 넣지 않는다", () => {
    const before = [segment("2026-11-25"), segment("2026-11-25"), segment("2026-11-20", { isSample: true })];
    const after = [...before, segment("2026-11-26")];
    expect(milestonesReachedProps(before, after)).toEqual([{ milestone: "sausage" }]);
    expect(milestonesReachedProps(after, [...after, segment("2026-11-26", { isSample: true })])).toEqual([]);
  });
});
