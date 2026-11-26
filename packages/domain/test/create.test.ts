import { describe, expect, it } from "vitest";
import { GIFT_SEGMENT_IDS, createEntry, createGiftSegments, createSegment, editEntry, endTimer, entrySchema, segmentSchema, startTimer, timerSessionSchema } from "../src";
import { fixedDeps } from "./fixtures";

describe("AC-2 레코드 만들기", () => {
  it("AC-2 기록과 마디는 UUID·createdAt·updatedAt을 채우고 스키마를 통과한다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 24, 21, 0));
    const e = createEntry(deps, { mood: 4, note: `  ${"가".repeat(100)}  ` });
    expect(entrySchema.parse(e)).toEqual(e);
    expect(e.createdAt).toBe(e.updatedAt);
    expect(e.note).toHaveLength(80);
    expect(createEntry(deps, { mood: 4, note: "   " })).not.toHaveProperty("note");

    const s = createSegment(deps, { source: "daily_entry", refId: e.id, mood: 4 });
    expect(segmentSchema.parse(s)).toMatchObject({ patternId: "knit", rarity: "common", earnedLocalDate: "2026-11-24" });
    expect(createGiftSegments(deps).map((g) => g.patternId)).toEqual(["ribbon", "ribbon"]);
    expect(createGiftSegments(deps).map((g) => g.id)).toEqual([...GIFT_SEGMENT_IDS]);
  });

  it("AC-3 같은 기분이면 언제 만들어도 같은 무늬이고 희귀도는 늘 common이다", () => {
    const { deps, setNow } = fixedDeps(new Date(2026, 10, 24, 21, 0));
    const first = createSegment(deps, { source: "daily_entry", mood: 5 });
    setNow(new Date(2027, 2, 3, 8, 0));
    const later = createSegment(deps, { source: "daily_entry", mood: 5 });
    for (const s of [first, later]) expect(s).toMatchObject({ rarity: "common", patternId: "hearts" });
  });

  it("AC-2 자정 직전 기록은 그날, 자정 뒤 기록은 다음 날이다", () => {
    const { deps, setNow } = fixedDeps(new Date(2026, 1, 28, 23, 59, 59));
    expect(createEntry(deps, { mood: 3 }).localDate).toBe("2026-02-28");
    setNow(new Date(2026, 2, 1, 0, 0, 0));
    expect(createEntry(deps, { mood: 3 }).localDate).toBe("2026-03-01");
  });

  it("AC-2 시계를 한 번만 읽어 자정 직전 기록의 createdAt과 날짜가 같은 날이다", () => {
    const times = [new Date(2026, 10, 24, 23, 59, 59, 999), new Date(2026, 10, 25, 0, 0, 0, 1)];
    let i = 0;
    const { deps } = fixedDeps(new Date());
    const e = createEntry({ ...deps, now: () => times[i++] ?? new Date() }, { mood: 3 });
    expect([e.localDate, e.createdAt]).toEqual(["2026-11-24", times[0]?.toISOString()]);
  });

  it("AC-2 자정을 넘긴 타이머는 끝난 날짜를 남긴다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 24, 23, 50));
    const done = endTimer(startTimer(deps, 1500), "completed", new Date(2026, 10, 25, 0, 15));
    expect(timerSessionSchema.parse(done)).toMatchObject({ status: "completed", endedLocalDate: "2026-11-25" });
  });

  it("AC-2 고치면 기분과 한 줄만 바뀌고 날짜는 그대로이며, 한 줄을 비우면 지운다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 24, 21, 0));
    const e = createEntry(deps, { mood: 2, note: "비 옴" });
    const later = new Date(2026, 10, 25, 9, 0);
    const edited = editEntry(e, { mood: 4, note: "  개었다  " }, later);
    expect(entrySchema.parse(edited)).toMatchObject({ id: e.id, localDate: "2026-11-24", mood: 4, note: "개었다", createdAt: e.createdAt, updatedAt: later.toISOString() });
    expect(editEntry(e, { mood: 4, note: " " }, later)).not.toHaveProperty("note");
  });
});
