import type { DayCell } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { pickShownDay } from "./pickDay";

const days: DayCell[] = [
  { date: "2026-11-23", state: "recorded", mood: 3 },
  { date: "2026-11-24", state: "rested" },
  { date: "2026-11-25", state: "recorded", mood: 5 },
  { date: "2026-11-26", state: "today" },
  { date: "2026-11-27", state: "future" },
];

describe("AC-5 처음 고르는 날", () => {
  it("AC-5 고른 날, 오늘, 가장 늦게 기록한 날 순서로 고르고, 누를 수 없는 칸은 건너뛴다", () => {
    expect(pickShownDay(days, "2026-11-24", "2026-11-26")?.date).toBe("2026-11-24");
    expect(pickShownDay(days, null, "2026-11-26")?.date).toBe("2026-11-25");
    expect(pickShownDay(days, "2026-11-27", "2026-11-26")?.date).toBe("2026-11-25");
    expect(pickShownDay(days, null, "2026-11-23")?.date).toBe("2026-11-23");
    expect(pickShownDay([{ date: "2026-11-26", state: "today" }], null, "2026-11-26")).toBeNull();
  });
});
