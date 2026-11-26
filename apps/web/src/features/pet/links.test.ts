import { createEntry, createGiftSegments, createSegment, type DomainDeps, type Entry } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { petLinks, latestMoodColor } from "./links";

let n = 0;
const at = (d: Date): DomainDeps => ({ now: () => d, random: () => 0.9, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const record = (d: Date, mood: 1 | 2 | 3 | 4 | 5) => {
  const entry = createEntry(at(d), { mood });
  return { entry, segment: createSegment(at(d), { source: "daily_entry", refId: entry.id, mood }) };
};

describe("캐릭터 무대 값", () => {
  const gifts = createGiftSegments(at(new Date(2026, 10, 20, 9)));
  const mon = record(new Date(2026, 10, 23, 21), 2);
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
    expect(latestMoodColor(segments, entries)).toBe("var(--color-mood-5)");
    expect(latestMoodColor(gifts, [])).toBe("var(--color-gift)");
  });
});
