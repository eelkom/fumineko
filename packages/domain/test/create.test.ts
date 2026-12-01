import { describe, expect, it } from "vitest";
import { GIFT_SEGMENT_IDS, GIFT_SEGMENTS, createEntry, lengthCm, createGiftSegments, createSegment, editEntry, endTimer, entrySchema, keepNote, repatternSegment, segmentSchema, startTimer, timerSessionSchema } from "../src";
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
  });

  it("AC-1 새 사용자의 선물은 선물 우표 한 장(마디 하나)이고, 첫 선물 id로 만든다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 24, 21, 0));
    expect(GIFT_SEGMENTS).toBe(1);
    const gifts = createGiftSegments(deps);
    expect(gifts.map((g) => [g.id, g.source, g.patternId])).toEqual([[GIFT_SEGMENT_IDS[0], "gift", "ribbon"]]);
  });

  it("AC-2 예전에 받은 두 번째 선물 마디도 선물 id로 남아 길이에 그대로 센다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 20, 9, 0));
    const [first] = createGiftSegments(deps);
    const second = { ...first!, id: GIFT_SEGMENT_IDS[1] };
    expect(GIFT_SEGMENT_IDS).toHaveLength(2);
    expect(segmentSchema.parse(second)).toEqual(second);
    expect(lengthCm([first!, second])).toBe(10);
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

describe("간직한 쪽지와 1년 뒤 받기", () => {
  it("AC-5 1년 뒤 받기는 힘들어 날 켰을 때만 남고, 다른 기분에는 남지 않는다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 26, 21, 0));
    expect(entrySchema.parse(createEntry(deps, { mood: 1, yearLetter: true }))).toMatchObject({ mood: 1, yearLetter: true });
    expect(createEntry(deps, { mood: 1, yearLetter: false })).not.toHaveProperty("yearLetter");
    expect(createEntry(deps, { mood: 3, yearLetter: true })).not.toHaveProperty("yearLetter");
  });

  it("AC-5 고치기로 다른 기분이 되면 1년 뒤 받기가 빠지고, 힘들어로 고치면 켜고 끌 수 있다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 26, 21, 0));
    const hard = createEntry(deps, { mood: 1, yearLetter: true });
    expect(editEntry(hard, { mood: 4 }, deps.now())).not.toHaveProperty("yearLetter");
    expect(editEntry(hard, { mood: 1, note: "비" }, deps.now())).toMatchObject({ yearLetter: true });
    expect(editEntry(hard, { mood: 1, yearLetter: false }, deps.now())).not.toHaveProperty("yearLetter");
    const ok = createEntry(deps, { mood: 3 });
    expect(editEntry(ok, { mood: 1, yearLetter: true }, deps.now())).toMatchObject({ mood: 1, yearLetter: true });
  });

  it("AC-7 쪽지를 간직하고 다시 풀 수 있고, 고친 시각이 바뀌며 고치기를 해도 남는다", () => {
    const { deps, setNow } = fixedDeps(new Date(2026, 10, 26, 21, 0));
    const e = createEntry(deps, { mood: 4, note: "산책" });
    setNow(new Date(2026, 10, 26, 21, 5));
    const kept = keepNote(e, true, deps.now());
    expect(entrySchema.parse(kept)).toMatchObject({ noteKept: true, note: "산책" });
    expect(kept.updatedAt > e.updatedAt).toBe(true);
    expect(editEntry(kept, { mood: 5 }, deps.now())).toMatchObject({ noteKept: true, mood: 5 });
    expect(keepNote(kept, false, deps.now())).not.toHaveProperty("noteKept");
  });
});

describe("AC-2 기분을 고치면 마디 무늬", () => {
  it("AC-2 기록 마디는 새 기분 무늬가 되고 고친 시각이 바뀌며, 집중·선물 마디는 그대로다", () => {
    const { deps, setNow } = fixedDeps(new Date(2026, 10, 27, 21, 0));
    const seg = createSegment(deps, { source: "daily_entry", mood: 1 });
    setNow(new Date(2026, 10, 27, 21, 5));
    const next = repatternSegment(seg, 4, deps.now());
    expect(next).toMatchObject({ id: seg.id, patternId: "knit", rarity: "common" });
    expect(next.updatedAt > seg.updatedAt).toBe(true);
    const focus = createSegment(deps, { source: "focus_timer" });
    expect(repatternSegment(focus, 4, deps.now())).toBe(focus);
    const [gift] = createGiftSegments(deps);
    expect(repatternSegment(gift!, 4, deps.now())).toBe(gift);
    expect(repatternSegment(next, 4, deps.now())).toBe(next);
  });
});
