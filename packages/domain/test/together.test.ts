import { describe, expect, it } from "vitest";
import { canShowAppNews, daysTogether, firstMetOn, seasonOf, softDelete } from "../src";
import { entry, segment } from "./fixtures";

describe("함께한 날", () => {
  it("AC-1 봉투를 보낸 날 수를 센다. 같은 날 여러 번은 하루이고, 예시와 지운 기록은 세지 않는다", () => {
    const gone = softDelete(entry("2026-11-05", 3), new Date("2026-11-05T10:00:00.000Z"));
    const entries = [entry("2026-11-01", 4), entry("2026-11-01", 2), entry("2026-11-03", 1), entry("2026-11-04", 5, { isSample: true }), gone];
    expect(daysTogether(entries)).toBe(2);
    expect(daysTogether([])).toBe(0);
  });

  it("AC-2 쉰 날이 있어도 줄지 않고 쌓이기만 한다", () => {
    const before = [entry("2026-11-01", 4), entry("2026-11-02", 4)];
    expect(daysTogether([...before, entry("2026-11-20", 4)])).toBe(3);
  });

  it("AC-1 처음 만난 날은 가장 이른 마디(선물 마디 포함)의 날이고, 예시와 지운 마디는 빼며 없으면 null이다", () => {
    const gone = softDelete(segment("2026-10-01"), new Date("2026-10-01T10:00:00.000Z"));
    expect(firstMetOn([segment("2026-11-03"), segment("2026-11-01", { source: "gift" }), segment("2026-10-15", { isSample: true }), gone])).toBe("2026-11-01");
    expect(firstMetOn([])).toBeNull();
  });
});

describe("이번 계절", () => {
  it.each([
    ["2026-03-01", "spring"],
    ["2026-05-31", "spring"],
    ["2026-06-01", "summer"],
    ["2026-08-31", "summer"],
    ["2026-09-01", "autumn"],
    ["2026-11-28", "autumn"],
    ["2026-12-01", "winter"],
    ["2027-02-28", "winter"],
  ] as const)("AC-3 %s는 %s다(기기 로컬 날짜의 달로 고른다)", (date, season) => {
    expect(seasonOf(date)).toBe(season);
  });
});

describe("AC-5 힘든 날에는 앱 소식 공지 한 줄을 접는다", () => {
  it("AC-5 오늘 마지막 봉투가 힘들어나 별로야면 접고, 그 밖의 기분이나 봉투가 없는 날에는 편다", () => {
    expect(canShowAppNews([], "2026-11-28")).toBe(true);
    expect(canShowAppNews([entry("2026-11-28", 3)], "2026-11-28")).toBe(true);
    expect(canShowAppNews([entry("2026-11-28", 1)], "2026-11-28")).toBe(false);
    expect(canShowAppNews([entry("2026-11-28", 2)], "2026-11-28")).toBe(false);
    expect(canShowAppNews([entry("2026-11-27", 1)], "2026-11-28")).toBe(true);
  });

  it("AC-5 같은 날 기분을 고쳐 보냈으면 마지막 봉투로 본다", () => {
    const first = entry("2026-11-28", 1, { createdAt: "2026-11-28T01:00:00.000Z" });
    const later = entry("2026-11-28", 4, { createdAt: "2026-11-28T09:00:00.000Z" });
    expect(canShowAppNews([first, later], "2026-11-28")).toBe(true);
    expect(canShowAppNews([later, { ...first, createdAt: "2026-11-28T10:00:00.000Z" }], "2026-11-28")).toBe(false);
  });

  it("AC-5 예시 기록과 지운 기록은 보지 않는다", () => {
    expect(canShowAppNews([entry("2026-11-28", 1, { isSample: true })], "2026-11-28")).toBe(true);
    expect(canShowAppNews([softDelete(entry("2026-11-28", 1), new Date("2026-11-28T10:00:00.000Z"))], "2026-11-28")).toBe(true);
  });
});
