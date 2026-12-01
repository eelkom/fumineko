import { createEntry, createGiftSegments, createSegment, softDelete, type DomainDeps, type Entry } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { formatLength } from "@/shared/lib/formatLength";
import { entryOn, lastSevenDays, linkDetail } from "./selectors";

let n = 0;
const at = (d: Date): DomainDeps => ({ now: () => d, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const record = (d: Date, mood: 1 | 2 | 3 | 4 | 5, note?: string) => {
  const entry = createEntry(at(d), { mood, ...(note ? { note } : {}) });
  return { entry, segment: createSegment(at(d), { source: "daily_entry", refId: entry.id, mood }) };
};

describe("오늘 화면 값", () => {
  const gifts = createGiftSegments(at(new Date(2026, 10, 20, 9)));
  const mon = record(new Date(2026, 10, 23, 21), 2, "비");
  const tue = record(new Date(2026, 10, 24, 21), 5);
  const focus = createSegment(at(new Date(2026, 10, 24, 22)), { source: "focus_timer" });
  const segments = [...gifts, mon.segment, tue.segment, focus];
  const entries: Entry[] = [mon.entry, tue.entry];

  it("최근 7일은 오늘로 끝나고 월말을 넘어도 이어진다", () => {
    const days = lastSevenDays({ entries, segments, timers: [] }, "2026-11-24");
    expect(days.map((d) => d.date)).toEqual(["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"]);
    expect(days.slice(-2).map((d) => d.mood)).toEqual([2, 5]);
    expect(lastSevenDays({ entries: [], segments: [], timers: [] }, "2026-12-02")[0]?.date).toBe("2026-11-26");
  });

  it("AC-4 후미가 온 뒤 기록하지 않은 지난 날만 쉬는 날이고, 오기 전 날과 기록 전 오늘은 아니다", () => {
    expect(lastSevenDays({ entries, segments, timers: [] }, "2026-11-24").map((d) => d.rested)).toEqual([false, false, true, true, true, false, false]);
    expect(lastSevenDays({ entries, segments, timers: [] }, "2026-11-25").at(-1)).toMatchObject({ date: "2026-11-25", mood: null, rested: false });
  });

  it("보낸 날은 실제 기록만이고 예시 날은 기분 칸으로 그려도 세지 않는다", () => {
    expect(lastSevenDays({ entries, segments, timers: [] }, "2026-11-24").filter((d) => d.sent).map((d) => d.date)).toEqual(["2026-11-23", "2026-11-24"]);
    const sample = { ...record(new Date(2026, 10, 22, 21), 4).entry, isSample: true };
    const days = lastSevenDays({ entries: [...entries, sample], segments, timers: [] }, "2026-11-24");
    expect(days.find((d) => d.date === "2026-11-22")).toMatchObject({ mood: 4, sent: false });
  });

  it("그날 기록은 지운 것과 예시를 빼고 가장 늦게 만든 것이다", () => {
    expect(entryOn([softDelete(tue.entry, new Date())], "2026-11-24")).toBeUndefined();
    expect(entryOn([{ ...tue.entry, isSample: true }], "2026-11-24")).toBeUndefined();
    expect(entryOn(entries, "2026-11-24")?.id).toBe(tue.entry.id);
  });

  it("고른 마디 설명은 선물, 집중, 기록을 가른다", () => {
    expect(linkDetail(gifts[0]!, entries)).toMatchObject({ kind: "gift", date: "2026-11-20" });
    expect(linkDetail(focus, entries)).toMatchObject({ kind: "focus" });
    expect(linkDetail(mon.segment, entries)).toEqual({ kind: "entry", date: "2026-11-23", rarity: "common", mood: 2, note: "비" });
  });

  it("AC-4 길이는 100cm 아래는 cm, 위는 m와 남은 cm로 나눠 쓴다", () => {
    expect(formatLength(25, "en")).toBe("25 cm");
    expect(formatLength(250, "en")).toBe("2 m 50 cm");
    expect(formatLength(1205, "en")).toBe("12 m 5 cm");
    expect(formatLength(100, "en")).toBe("1 m");
    expect(formatLength(120, "ko")).toBe("1m 20cm");
  });
});
