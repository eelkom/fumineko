import { describe, expect, it } from "vitest";
import { dayPart, friendsInYard, freeVisitor, localHour, metDay, regularVisitors, yardVisitors } from "../src";

describe("AC-1 후미와 만난 지 N일", () => {
  it("AC-1 처음 연 날이 1일째이고 기록, 쉬기와 상관없이 하루에 하나씩 는다", () => {
    expect(metDay("2026-12-01", "2026-12-01")).toBe(1);
    expect(metDay("2026-12-01", "2026-12-02")).toBe(2);
    expect(metDay("2026-12-01", "2027-03-10")).toBe(100);
  });

  it("AC-1 달과 해를 넘겨도 달력으로 센다", () => {
    expect(metDay("2026-02-28", "2026-03-01")).toBe(2);
    expect(metDay("2026-12-31", "2027-01-01")).toBe(2);
  });

  it("AC-1 처음 만난 날을 모르거나 기기 시계가 그보다 앞서 있어도 1일째 밑으로 줄지 않는다", () => {
    expect(metDay(null, "2026-12-12")).toBe(1);
    expect(metDay("2026-12-12", "2026-12-10")).toBe(1);
  });
});

describe("AC-7 시간대", () => {
  it("AC-7 아침 6~11시, 낮 11~17시, 저녁 17~21시, 밤 21~6시이고 시작 시각을 포함한다", () => {
    const cases: [number, string][] = [
      [0, "night"],
      [5, "night"],
      [6, "morning"],
      [10, "morning"],
      [11, "day"],
      [16, "day"],
      [17, "evening"],
      [20, "evening"],
      [21, "night"],
      [23, "night"],
    ];
    for (const [hour, part] of cases) expect(dayPart(hour), `${hour}시`).toBe(part);
  });

  it("AC-7 친구는 아침 6시부터 마당에 있고 밤 9시가 되면 집에 간다", () => {
    expect(friendsInYard(5)).toBe(false);
    expect(friendsInYard(6)).toBe(true);
    expect(friendsInYard(20)).toBe(true);
    expect(friendsInYard(21)).toBe(false);
    expect(friendsInYard(0)).toBe(false);
  });

  it("AC-7 시각은 기기 로컬 시각의 시로 읽는다", () => {
    expect(localHour(new Date(2026, 11, 12, 20, 59))).toBe(20);
    expect(localHour(new Date(2026, 11, 12, 21, 0))).toBe(21);
  });
});

describe("AC-6 친구 방문", () => {
  it("AC-6 무료는 만난 지 7일째 소바, 30일째 포테, 100일째 유즈가 처음 놀러 오고 다른 날은 오지 않는다", () => {
    expect(freeVisitor(7)).toBe("soba");
    expect(freeVisitor(30)).toBe("pote");
    expect(freeVisitor(100)).toBe("yuzu");
    for (const n of [1, 6, 8, 14, 29, 31, 99, 101, 200]) expect(freeVisitor(n), `${n}일째`).toBeNull();
  });

  it("AC-6 단골은 만난 지 N일로 소바, 포테, 유즈가 하루씩 차례로 온다", () => {
    expect(regularVisitors(1)).toEqual(["soba"]);
    expect(regularVisitors(2)).toEqual(["pote"]);
    expect(regularVisitors(3)).toEqual(["yuzu"]);
    expect(regularVisitors(4)).toEqual(["soba"]);
    expect(regularVisitors(8)).toEqual(["pote"]);
  });

  it("AC-6 같은 N일이면 언제 물어도 같은 친구다", () => {
    expect(regularVisitors(40)).toEqual(regularVisitors(40));
  });

  it("AC-6 만난 지 7의 배수인 날에는 셋이 모인다", () => {
    for (const n of [7, 14, 21, 70]) expect(regularVisitors(n), `${n}일째`).toEqual(["soba", "pote", "yuzu"]);
    expect(regularVisitors(13)).toHaveLength(1);
    expect(regularVisitors(15)).toHaveLength(1);
  });

  it("AC-6 AC-7 지금 마당에 있는 친구: 무료와 단골에 따라 고르고 밤 9시부터 아침 6시 전까지는 없다", () => {
    expect(yardVisitors({ metDay: 7, regular: false, hour: 12 })).toEqual(["soba"]);
    expect(yardVisitors({ metDay: 8, regular: false, hour: 12 })).toEqual([]);
    expect(yardVisitors({ metDay: 8, regular: true, hour: 12 })).toEqual(["pote"]);
    expect(yardVisitors({ metDay: 14, regular: true, hour: 6 })).toEqual(["soba", "pote", "yuzu"]);
    expect(yardVisitors({ metDay: 7, regular: false, hour: 21 })).toEqual([]);
    expect(yardVisitors({ metDay: 8, regular: true, hour: 5 })).toEqual([]);
  });
});
