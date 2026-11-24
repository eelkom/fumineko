import { createEntry, createGiftSegments, createSegment, softDelete, type DomainDeps, type Entry } from "@nobinobi/domain";
import { describe, expect, it } from "vitest";
import { formatLength } from "./formatLength";
import { entryOn, growthSummary, lastSevenDays, linkDetail, petLinks, scarfColor } from "./selectors";

let n = 0;
const at = (d: Date): DomainDeps => ({ now: () => d, random: () => 0.9, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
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

  it("마디는 선물, 기록(그날 기분 색), 집중(집중 색) 순으로 놓인다", () => {
    expect(petLinks(segments, entries).map((l) => [l.source, l.ground ?? null])).toEqual([
      ["gift", null],
      ["gift", null],
      ["daily_entry", "var(--color-mood-2)"],
      ["daily_entry", "var(--color-mood-5)"],
      ["focus_timer", "var(--color-focus)"],
    ]);
  });

  it("목도리는 가장 최근 기록의 기분 색이고, 기록이 없으면 선물 색이다", () => {
    expect(scarfColor(segments, entries)).toBe("var(--color-mood-5)");
    expect(scarfColor(gifts, [])).toBe("var(--color-gift)");
  });

  it("최근 7일은 오늘로 끝나고 월말을 넘어도 이어진다", () => {
    const days = lastSevenDays(entries, "2026-11-24");
    expect(days.map((d) => d.date)).toEqual(["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"]);
    expect(days.slice(-2).map((d) => d.mood)).toEqual([2, 5]);
    expect(lastSevenDays([], "2026-12-02")[0]?.date).toBe("2026-11-26");
  });

  it("길이·연속 기록·다음 목표를 도메인 규칙으로 낸다", () => {
    expect(growthSummary(segments, entries, "2026-11-24")).toMatchObject({ cm: 25, streak: 2, goal: { next: { id: "baguette" }, remainingCm: 40 } });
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

  it("길이는 100cm 아래는 cm, 위는 m로 쓴다", () => {
    expect(formatLength(25, "en")).toBe("25 cm");
    expect(formatLength(250, "en")).toBe("2.5 m");
    expect(formatLength(1205, "en")).toBe("12.05 m");
  });
});
