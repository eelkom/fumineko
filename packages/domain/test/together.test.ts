import { describe, expect, it } from "vitest";
import { appNoticeRequested, daysTogether, firstMetOn, requestAppNotice, seasonOf, softDelete } from "../src";
import { entry, segment } from "./fixtures";

const deps = { now: () => new Date("2026-11-28T12:00:00.000Z") };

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

describe("앱 알림 신청", () => {
  it("AC-4 신청하면 신청한 날이 남고, 다시 신청해도 처음 날이 그대로다", () => {
    expect(appNoticeRequested([])).toBe(false);
    const first = requestAppNotice(undefined, "2026-11-28", deps);
    expect(first.appNoticeOn).toBe("2026-11-28");
    expect(appNoticeRequested([first])).toBe(true);
    expect(requestAppNotice(first, "2026-12-01", deps).appNoticeOn).toBe("2026-11-28");
  });
});
