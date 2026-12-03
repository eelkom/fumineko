import { describe, expect, it } from "vitest";
import { profileSchema, setYearLettersEnabled, softDelete, yearLetterFor, yearLettersEnabled, type Mood } from "../src";
import { entry } from "./fixtures";

const now = { now: () => new Date("2026-11-26T03:00:00.000Z") };

describe("AC-1 1년 뒤 같은 날 편지가 온다", () => {
  it("AC-1 기록한 날의 1년 뒤 같은 날에 그날 기록이 오고, 전날과 다음 날에는 오지 않는다", () => {
    const letter = entry("2025-11-26", 4, { note: "붕어빵을 나눠 먹었다" });
    expect(yearLetterFor([letter], "2026-11-26")).toEqual({ date: "2025-11-26", entry: letter });
    expect(yearLetterFor([letter], "2026-11-25")).toBeNull();
    expect(yearLetterFor([letter], "2026-11-27")).toBeNull();
  });

  it("AC-1 그 달에 같은 날이 없으면 말일에 온다(2월 29일 기록은 다음 해 2월 28일)", () => {
    const leap = entry("2028-02-29", 3);
    expect(yearLetterFor([leap], "2029-02-28")?.entry).toBe(leap);
    expect(yearLetterFor([leap], "2029-03-01")).toBeNull();
    const feb28 = entry("2028-02-28", 4);
    expect(yearLetterFor([leap, feb28], "2029-02-28")).toEqual({ date: "2028-02-29", entry: leap });
    expect(yearLetterFor([feb28, leap], "2029-02-28")).toEqual({ date: "2028-02-29", entry: leap });
  });

  it("AC-1 그날 기록이 여럿이면 가장 늦은 기록이 오고, 예시와 지운 기록은 오지 않는다", () => {
    const early = entry("2025-11-26", 2, { id: "a", createdAt: "2025-11-26T01:00:00.000Z" });
    const late = entry("2025-11-26", 5, { id: "b", createdAt: "2025-11-26T09:00:00.000Z" });
    expect(yearLetterFor([late, early], "2026-11-26")?.entry).toBe(late);
    expect(yearLetterFor([entry("2025-11-26", 4, { isSample: true })], "2026-11-26")).toBeNull();
    expect(yearLetterFor([softDelete(late, new Date("2025-11-27T00:00:00.000Z"))], "2026-11-26")).toBeNull();
  });
});

describe("AC-2 힘들어 날 기록은 켰을 때만 온다", () => {
  it.each([1] as Mood[])("AC-2 기분 %i 기록은 1년 뒤 받기를 켰을 때만 온다", (mood) => {
    expect(yearLetterFor([entry("2025-11-26", mood)], "2026-11-26")).toBeNull();
    expect(yearLetterFor([entry("2025-11-26", mood, { yearLetter: true })], "2026-11-26")).not.toBeNull();
  });
});

describe("AC-4 1년 배달은 끌 수 있다", () => {
  it("AC-4 기본은 받고, 끄면 프로필에 표시가 남아 스키마를 통과하며, 다시 켜면 표시가 지워진다", () => {
    expect(yearLettersEnabled([])).toBe(true);
    const off = setYearLettersEnabled(undefined, false, now);
    expect(profileSchema.parse(off)).toEqual(off);
    expect(yearLettersEnabled([off])).toBe(false);
    const on = setYearLettersEnabled(off, true, now);
    expect(on).not.toHaveProperty("yearLettersOff");
    expect(yearLettersEnabled([on])).toBe(true);
  });
});
