import { describe, expect, it } from "vitest";
import { newsFor, todayBubble, WIDGET_BAND_SEGMENTS, WIDGET_DAYS, widgetDays, type ReportData } from "../src";
import { entry, segment } from "./fixtures";

const none: ReportData = { entries: [], segments: [], timers: [] };

/** 11월 20일에 와서 until까지 날마다 봉투를 보낸 사람. 12월 8일(화)이 보통 오늘이다 */
function regular(until = "2026-12-07"): ReportData {
  const entries = [];
  const segments = [segment("2026-11-20", { source: "gift", patternId: "ribbon" })];
  for (let d = new Date(Date.UTC(2026, 10, 20)); d.toISOString().slice(0, 10) <= until; d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toISOString().slice(0, 10);
    const e = entry(date, 4);
    entries.push(e);
    segments.push(segment(date, { refId: e.id, patternId: "knit" }));
  }
  return { entries, segments, timers: [] };
}

describe("위젯 날마다의 자료", () => {
  it("AC-7 오늘부터 14일을 날짜 순서로 만들고 날마다 그날 소식을 고른다", () => {
    const days = widgetDays(regular(), "2026-12-08");
    expect(days).toHaveLength(WIDGET_DAYS);
    expect(days[0]!.date).toBe("2026-12-08");
    expect(days[13]!.date).toBe("2026-12-21");
    expect(days[0]!.newsId).toBe("n32");
    for (const day of days) expect(day.newsId).toBe(newsFor(day.date));
  });

  it("AC-1 오늘 보내기 전이면 기다림과 빈 우표 틀, 말풍선은 보내기 전 한 줄이다", () => {
    const [today] = widgetDays(regular(), "2026-12-08");
    expect(today).toMatchObject({ fumi: "waiting", todayStamp: "frame", bubble: "before" });
  });

  it("AC-1 오늘 보냈으면 보냄과 그날 기분 우표, 말풍선은 보낸 뒤 한 줄이다", () => {
    const [today] = widgetDays(regular("2026-12-08"), "2026-12-08");
    expect(today).toMatchObject({ fumi: "sent", todayStamp: "mood4", bubble: "after" });
  });

  it("AC-1 오늘 쉬기를 눌렀으면 쉼과 달 우표다", () => {
    const [today] = widgetDays({ ...regular(), restedOn: "2026-12-08" }, "2026-12-08");
    expect(today).toMatchObject({ fumi: "rested", todayStamp: "rest" });
  });

  it("AC-1 쉬기를 눌렀어도 오늘 보냈으면 보냄이다", () => {
    const [today] = widgetDays({ ...regular("2026-12-08"), restedOn: "2026-12-08" }, "2026-12-08");
    expect(today).toMatchObject({ fumi: "sent", todayStamp: "mood4" });
  });

  it("AC-1 후미와 만난 지 N일은 첫 마디가 생긴 날을 1일째로 날마다 하나씩 센다", () => {
    const [today, tomorrow] = widgetDays(regular(), "2026-12-08");
    // 11월 20일이 1일째
    expect(today!.metDay).toBe(19);
    expect(tomorrow!.metDay).toBe(20);
  });

  it("AC-2 기록한 날, 쉰 날, 비운 날을 모두 세어 줄거나 끊기지 않고, 지운 마디와 예시 마디는 첫날에서 뺀다", () => {
    // 11월 20일에 와서 11월 22일까지만 보내고 그 뒤로 비운 사람
    const data = regular("2026-11-22");
    const extra = [segment("2026-11-01", { isSample: true }), segment("2026-11-02", { deletedAt: "2026-11-03T00:00:00.000Z" })];
    const days = widgetDays({ ...data, segments: [...data.segments, ...extra], restedOn: "2026-12-08" }, "2026-12-08");
    expect(days.map((d) => d.metDay)).toEqual(Array.from({ length: WIDGET_DAYS }, (_, i) => 19 + i));
  });

  it("AC-7 자정이 지난 다음 날은 보내기 전으로 돌아가고 어제는 기분 우표로 남는다", () => {
    const [today, tomorrow] = widgetDays(regular("2026-12-08"), "2026-12-08");
    expect(today!.week.at(-1)).toEqual({ date: "2026-12-08", stamp: "mood4" });
    expect(tomorrow).toMatchObject({ date: "2026-12-09", fumi: "waiting", todayStamp: "frame", bubble: "before" });
    expect(tomorrow!.week.at(-2)).toEqual({ date: "2026-12-08", stamp: "mood4" });
    expect(tomorrow!.week.at(-1)).toEqual({ date: "2026-12-09", stamp: "frame" });
  });

  it("AC-5 기록하지 않고 지난 오늘은 다음 날부터 달 우표다", () => {
    const [today, tomorrow] = widgetDays(regular(), "2026-12-08");
    expect(today!.week.at(-1)!.stamp).toBe("frame");
    expect(tomorrow!.week.at(-2)!.stamp).toBe("rest");
  });

  it("AC-5 쉬기를 누른 오늘은 다음 날에도 달 우표고, 다음 날은 쉬지 않았다", () => {
    const [, tomorrow] = widgetDays({ ...regular(), restedOn: "2026-12-08" }, "2026-12-08");
    expect(tomorrow).toMatchObject({ fumi: "waiting", todayStamp: "frame" });
    expect(tomorrow!.week.at(-2)!.stamp).toBe("rest");
  });

  it("AC-3 최근 7일은 오늘로 끝나고 보낸 날 수는 예시를 뺀 실제 봉투만 센다", () => {
    const data = regular("2026-12-05");
    const sample = entry("2026-12-07", 2, { isSample: true });
    const [today] = widgetDays({ ...data, entries: [...data.entries, sample] }, "2026-12-08");
    expect(today!.week.map((d) => d.date)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"]);
    expect(today!.week.map((d) => d.stamp)).toEqual(["mood4", "mood4", "mood4", "mood4", "rest", "rest", "frame"]);
    expect(today!.weekSentDays).toBe(4);
  });

  it("AC-5 후미가 오기 전 날은 우표 없이 비워 둔다", () => {
    const [nov] = widgetDays(regular(), "2026-11-22");
    expect(nov!.week.map((d) => d.stamp)).toEqual(["blank", "blank", "blank", "blank", "mood4", "mood4", "mood4"]);
  });

  it("AC-4 이번 달은 일요일 시작 빈칸, 날짜마다 우표, 맡긴 편지 수를 담는다", () => {
    const [today] = widgetDays(regular(), "2026-12-08");
    const month = today!.month;
    expect(month.start).toBe("2026-12-01");
    expect(month.leadingBlanks).toBe(2);
    expect(month.days).toHaveLength(31);
    expect(month.days[0]).toEqual({ date: "2026-12-01", stamp: "mood4" });
    expect(month.days[6]).toEqual({ date: "2026-12-07", stamp: "mood4" });
    expect(month.days[7]).toEqual({ date: "2026-12-08", stamp: "frame" });
    expect(month.days[30]).toEqual({ date: "2026-12-31", stamp: "frame" });
    expect(month.letters).toBe(7);
  });

  it("AC-7 달이 바뀌면 그날부터 새 달 달력이다", () => {
    const days = widgetDays(regular("2026-12-25"), "2026-12-25");
    const newYear = days.find((d) => d.date === "2027-01-01")!;
    expect(days.find((d) => d.date === "2026-12-31")!.month.start).toBe("2026-12-01");
    expect(newYear.month).toMatchObject({ start: "2027-01-01", leadingBlanks: 5, letters: 0 });
    expect(newYear.month.days).toHaveLength(31);
    expect(newYear.month.days[0]).toEqual({ date: "2027-01-01", stamp: "frame" });
    // 해를 넘긴 7일 띠는 지난해 끝 날들을 달 우표로 이어 보인다
    expect(newYear.week.map((d) => d.stamp)).toEqual(["rest", "rest", "rest", "rest", "rest", "rest", "frame"]);
  });

  it("AC-12 기록이 하나도 없으면 인사 말풍선, 만난 첫날, 지난 날은 비우고 오늘은 빈 틀이다", () => {
    const days = widgetDays(none, "2026-12-08");
    expect(days).toHaveLength(WIDGET_DAYS);
    expect(days[0]).toMatchObject({ fumi: "waiting", todayStamp: "frame", bubble: "welcome", metDay: 1, weekSentDays: 0, band: [] });
    expect(days[0]!.week.map((d) => d.stamp)).toEqual(["blank", "blank", "blank", "blank", "blank", "blank", "frame"]);
    expect(days[0]!.month.letters).toBe(0);
  });

  it("AC-11 예시 기록만 있으면 보낸 적 없는 것으로 본다", () => {
    const sample = entry("2026-12-07", 5, { isSample: true });
    const [today] = widgetDays({ ...none, entries: [sample], segments: [segment("2026-12-07", { isSample: true, refId: sample.id })] }, "2026-12-08");
    expect(today).toMatchObject({ bubble: "welcome", metDay: 1, weekSentDays: 0, band: [] });
    expect(today!.week.at(-2)!.stamp).toBe("blank");
  });

  it("AC-2 허리 우표는 머리 쪽 마디부터 정해진 수만 담고 예시 마디는 뺀다", () => {
    const data = regular();
    const [today] = widgetDays({ ...data, segments: [...data.segments, segment("2026-12-07", { isSample: true, patternId: "hearts" })] }, "2026-12-08");
    expect(today!.band).toHaveLength(WIDGET_BAND_SEGMENTS);
    expect(today!.band.every((p) => p === "knit")).toBe(true);
    const [young] = widgetDays({ ...none, segments: [segment("2026-12-08", { source: "gift", patternId: "ribbon" })] }, "2026-12-08");
    expect(young!.band).toEqual(["ribbon"]);
  });

  it("다른 수의 날을 달라고 하면 그만큼 만든다", () => {
    expect(widgetDays(none, "2026-12-08", 3).map((d) => d.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });
});

describe("오늘 화면 말풍선", () => {
  it("보낸 봉투가 없으면 인사, 오늘 보내기 전과 뒤는 다른 한 줄이다", () => {
    expect(todayBubble({ sent: false, sentToday: false })).toBe("welcome");
    expect(todayBubble({ sent: true, sentToday: false })).toBe("before");
    expect(todayBubble({ sent: true, sentToday: true })).toBe("after");
  });
});
