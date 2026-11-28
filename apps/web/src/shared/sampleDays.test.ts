import type { DayCell, Entry } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { withSampleDays } from "./sampleDays";

const meta = (id: string) => ({ id, createdAt: "2026-11-21T00:00:00.000Z", updatedAt: "2026-11-21T00:00:00.000Z" });
const sample = (localDate: string, mood: Entry["mood"]): Entry => ({ ...meta(`s-${localDate}`), localDate, mood, isSample: true });

describe("요일 칸에 겹친 일주일 예시", () => {
  const days: DayCell[] = [
    { date: "2026-11-20", state: "before" },
    { date: "2026-11-21", state: "before" },
    { date: "2026-11-22", state: "before" },
    { date: "2026-11-23", state: "recorded", mood: 5 },
    { date: "2026-11-24", state: "today" },
  ];

  it("AC-1 예시 날은 그 기분 칸, 예시 사이 빈 날은 쉬는 날이 되고, 실기록과 오늘, 예시 밖 날은 그대로다", () => {
    const entries = [sample("2026-11-21", 4), sample("2026-11-23", 2)];
    expect(withSampleDays(days, entries)).toEqual([
      { date: "2026-11-20", state: "before" },
      { date: "2026-11-21", state: "recorded", mood: 4 },
      { date: "2026-11-22", state: "rested" },
      { date: "2026-11-23", state: "recorded", mood: 5 },
      { date: "2026-11-24", state: "today" },
    ]);
  });

  it("예시가 없으면 칸을 바꾸지 않는다", () => {
    expect(withSampleDays(days, [])).toEqual(days);
  });
});
