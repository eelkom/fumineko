import { describe, expect, it } from "vitest";
import { arrivalDate, dayCells, keptNotes, monthlyReport, monthRange, noteFor, weeklyReport, weekRange, type Entry } from "../src";
import { entry, segment } from "./fixtures";

const none = { entries: [], segments: [], timers: [] };

describe("주와 달의 범위", () => {
  it("AC-1 주는 일요일에 시작하고 해를 넘긴다", () => {
    expect(weekRange("2026-11-29")).toEqual({ start: "2026-11-29", end: "2026-12-05" });
    expect(weekRange("2027-01-01")).toEqual({ start: "2026-12-27", end: "2027-01-02" });
  });

  it("달은 1일부터 말일까지이고 윤달을 안다", () => {
    expect(monthRange("2026-11-26")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(monthRange("2024-02-10")).toEqual({ start: "2024-02-01", end: "2024-02-29" });
    expect(monthRange("2026-12-31")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  });
});

describe("AC-3 후미가 온 날", () => {
  it("AC-3 예시가 아닌 마디와 기록 중 가장 이른 날, 지운 것도 넣는다", () => {
    const data = {
      entries: [entry("2026-11-10", 3, { isSample: true }), entry("2026-11-14", 3, { deletedAt: "2026-11-15T00:00:00.000Z" })],
      segments: [segment("2026-11-09", { isSample: true }), segment("2026-11-16")],
    };
    expect(arrivalDate(data, "2026-11-26")).toBe("2026-11-14");
  });

  it("AC-3 아무것도 없으면 오늘", () => {
    expect(arrivalDate(none, "2026-11-26")).toBe("2026-11-26");
  });
});

describe("AC-3 칸 상태 다섯", () => {
  const data = {
    entries: [entry("2026-11-03", 4), entry("2026-11-03", 2, { createdAt: "2026-11-03T20:00:00.000Z" }), entry("2026-11-05", 5, { isSample: true })],
    segments: [segment("2026-11-02")],
    timers: [],
  };
  const today = "2026-11-06";
  const states = () =>
    dayCells(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06", "2026-11-07"], data, today).map((c) => c.state);

  it("AC-3 오기 전, 쉬는 날, 기록한 날, 오늘, 앞으로 올 날을 나눈다", () => {
    expect(states()).toEqual(["before", "rested", "recorded", "rested", "today", "future"]);
  });

  it("AC-3 같은 날 기록이 둘이면 나중 기록의 기분과 그날 쪽지", () => {
    const cell = dayCells(["2026-11-03"], data, today)[0];
    expect(cell).toMatchObject({ state: "recorded", mood: 2, noteId: noteFor(data.entries, "2026-11-03") });
  });

  it("AC-3 오늘 기록이 있으면 오늘 칸은 기록한 날", () => {
    const withToday = { ...data, entries: [...data.entries, entry(today, 3)] };
    expect(dayCells([today], withToday, today)[0]?.state).toBe("recorded");
  });

  it("AC-3 지운 기록만 있는 지난 날은 쉬는 날", () => {
    const deleted = { ...data, entries: [entry("2026-11-04", 3, { deletedAt: "2026-11-04T10:00:00.000Z" })] };
    expect(dayCells(["2026-11-04"], deleted, today)[0]?.state).toBe("rested");
  });

  it("AC-3 위기 신호가 보인 날은 기록한 날이지만 쪽지가 없다", () => {
    const crisis = { ...data, entries: [entry("2026-11-04", 1, { note: "죽고 싶어" })] };
    const cell = dayCells(["2026-11-04"], crisis, today)[0];
    expect(cell).toMatchObject({ state: "recorded", mood: 1 });
    expect(cell).not.toHaveProperty("noteId");
  });
});

describe("AC-1 주간 리포트", () => {
  const data = {
    entries: [
      entry("2026-12-28", 5),
      entry("2026-12-28", 4, { createdAt: "2026-12-28T22:00:00.000Z" }),
      entry("2026-12-29", 5),
      entry("2027-01-01", 2),
      entry("2026-12-27", 1),
      entry("2026-12-30", 3, { isSample: true }),
      entry("2026-12-22", 3),
    ],
    segments: [segment("2026-12-20"), segment("2026-12-28"), segment("2027-01-01"), segment("2026-12-30", { isSample: true })],
    timers: [],
  };
  // 2027-01-01은 금요일. 이번 주는 2026-12-27(일)부터 오늘까지
  const r = weeklyReport(data, "2027-01-01");

  it("AC-1 이번 주는 일요일부터 오늘까지만이고 아직 오지 않은 날이 없다. 예시는 세지 않는다", () => {
    expect(r).toMatchObject({ start: "2026-12-27", end: "2027-01-01", recordedDays: 4 });
    expect(r.days.map((d) => d.state)).toEqual(["recorded", "recorded", "recorded", "rested", "rested", "recorded"]);
  });

  it("AC-2 작은 무대에 놓을 이번 주 마디는 이번 주에 받은 마디다(그림이라 예시도 넣는다)", () => {
    const ids = (dates: string[]) => data.segments.filter((x) => dates.includes(x.earnedLocalDate)).map((x) => x.id);
    expect(r.segmentIds).toEqual(ids(["2026-12-28", "2027-01-01", "2026-12-30"]));
  });

  it("AC-6 지난주는 일요일부터 토요일까지 일곱 날이다", () => {
    const last = weeklyReport(data, "2027-01-01", -1);
    expect(last).toMatchObject({ start: "2026-12-20", end: "2026-12-26", recordedDays: 1 });
    expect(last.days.map((d) => d.state)).toEqual(["rested", "rested", "recorded", "rested", "rested", "rested", "rested"]);
  });

  it("AC-3 가장 최근 쪽지는 이번 주 가장 늦게 기록한 날의 것", () => {
    expect(r.latestNote).toEqual({ date: "2027-01-01", noteId: noteFor(data.entries, "2027-01-01") });
  });

  it("AC-3 이번 주 가장 늦게 기록한 날이 위기 신호가 보인 날이면 앞 날 쪽지를 끌어오지 않는다", () => {
    const crisis = { ...data, entries: [...data.entries, entry("2027-01-02", 1, { note: "자해" })] };
    expect(weeklyReport(crisis, "2027-01-02")).toMatchObject({ recordedDays: 5, latestNote: null });
  });

  it("AC-5 기록이 없는 주는 0과 빈 쪽지이고, 오늘 앞 날은 후미가 오기 전이다", () => {
    // 2026-11-26은 목요일
    const empty = weeklyReport(none, "2026-11-26");
    expect(empty).toMatchObject({ start: "2026-11-22", end: "2026-11-26", recordedDays: 0, latestNote: null });
    expect(empty.days.map((d) => d.state)).toEqual(["before", "before", "before", "before", "today"]);
  });
});

describe("월간 리포트", () => {
  it("AC-2 일요일 시작 앞 빈칸, 말일까지의 칸, 이번 달 수", () => {
    const data = {
      entries: [entry("2026-11-02", 4), entry("2026-11-20", 1), entry("2026-10-31", 5)],
      segments: [segment("2026-10-31")],
      timers: [],
    };
    const r = monthlyReport(data, "2026-11-26");
    // 2026-11-01은 일요일
    expect(r.leadingBlanks).toBe(0);
    expect(r.days).toHaveLength(30);
    expect(r).toMatchObject({ start: "2026-11-01", end: "2026-11-30", recordedDays: 2, noteCount: 2, moodCounts: [1, 0, 0, 1, 0] });
    expect(r.days[0]?.state).toBe("rested");
    expect(r.days.at(-1)?.state).toBe("future");
  });

  it("AC-3 달 중간에 온 후미는 그 앞 날을 쉬는 날로 보지 않는다", () => {
    const r = monthlyReport({ entries: [entry("2026-02-15", 3)], segments: [], timers: [] }, "2026-02-20");
    // 2026-02-01은 일요일
    expect(r.leadingBlanks).toBe(0);
    expect(r.days).toHaveLength(28);
    expect(r.days.slice(13, 20).map((d) => d.state)).toEqual(["before", "recorded", "rested", "rested", "rested", "rested", "today"]);
  });

  it("AC-6 지난달을 보면 그 달 1일부터 말일까지이고 앞으로 올 날이 없다", () => {
    const data = { entries: [entry("2026-10-03", 2), entry("2026-11-02", 4)], segments: [], timers: [] };
    const r = monthlyReport(data, "2026-11-26", "2026-10-17");
    // 2026-10-01은 목요일
    expect(r).toMatchObject({ start: "2026-10-01", end: "2026-10-31", leadingBlanks: 4, recordedDays: 1 });
    expect(r.days.map((d) => d.state).filter((s) => s === "future" || s === "today")).toEqual([]);
    expect(r.days.slice(0, 4).map((d) => d.state)).toEqual(["before", "before", "recorded", "rested"]);
  });
});

describe("월간 카드에 넣을 간직한 쪽지", () => {
  const data = (entries: Entry[]) => ({ entries, segments: [], timers: [] });
  it("AC-2 그달 간직한 쪽지를 최근 것부터 정한 장수만큼 고르고, 간직하지 않은 날과 다른 달은 뺀다", () => {
    const entries = [
      entry("2026-10-30", 4, { noteKept: true }),
      entry("2026-11-03", 3, { noteKept: true, note: "셋째 날" }),
      entry("2026-11-10", 2, { noteKept: true }),
      entry("2026-11-12", 5),
      entry("2026-11-25", 4, { noteKept: true }),
    ];
    const report = monthlyReport(data(entries), "2026-11-26");
    expect(keptNotes(report, entries, 2).map((n) => n.date)).toEqual(["2026-11-25", "2026-11-10"]);
    expect(keptNotes(report, entries, 5).map((n) => n.date)).toEqual(["2026-11-25", "2026-11-10", "2026-11-03"]);
    const third = keptNotes(report, entries, 5)[2]!;
    expect(third).toMatchObject({ date: "2026-11-03", line: "셋째 날" });
    const day = report.days.find((d) => d.date === "2026-11-03");
    expect(day?.state === "recorded" && third.noteId === day.noteId).toBe(true);
  });

  it("AC-2 쪽지가 없는 날(위기 신호 날)은 간직했어도 넣지 않는다", () => {
    const entries = [entry("2026-11-03", 1, { noteKept: true, note: "죽고 싶어" })];
    expect(keptNotes(monthlyReport(data(entries), "2026-11-26"), entries, 2)).toEqual([]);
  });
});
