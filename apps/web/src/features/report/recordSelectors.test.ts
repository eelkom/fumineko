import { createEntry, softDelete, type DomainDeps } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { entriesNewestFirst, groupByMonth } from "./recordSelectors";

let n = 0;
const at = (d: Date): DomainDeps => ({ now: () => d, uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });

describe("AC-5 기록 목록", () => {
  it("AC-5 최근 날짜부터, 같은 날이면 나중에 남긴 것부터 놓고 예시·지운 기록은 뺀다", () => {
    const old = createEntry(at(new Date(2026, 10, 20, 21)), { mood: 1, note: "오래전" });
    const morning = createEntry(at(new Date(2026, 10, 24, 8)), { mood: 2, note: "아침" });
    const night = createEntry(at(new Date(2026, 10, 24, 22)), { mood: 4, note: "밤" });
    const sample = { ...createEntry(at(new Date(2026, 10, 23, 21)), { mood: 5, note: "예시" }), isSample: true };
    const gone = softDelete(createEntry(at(new Date(2026, 10, 22, 21)), { mood: 3, note: "지움" }), new Date(2026, 10, 22, 22));
    expect(entriesNewestFirst([old, morning, sample, gone, night]).map((e) => e.note)).toEqual(["밤", "아침", "오래전"]);
  });
});

describe("보낸 봉투 달 묶음", () => {
  it("AC-5 최근 것부터 놓인 순서를 지키며 달마다 묶고, 해가 바뀌어도 달을 가른다", () => {
    const groups = groupByMonth([{ localDate: "2027-01-02" }, { localDate: "2026-12-31" }, { localDate: "2026-12-01" }, { localDate: "2026-11-30" }] as const);
    expect(groups.map((g) => [g.month, g.items.map((i) => i.localDate)])).toEqual([
      ["2027-01", ["2027-01-02"]],
      ["2026-12", ["2026-12-31", "2026-12-01"]],
      ["2026-11", ["2026-11-30"]],
    ]);
  });
});
