import { describe, expect, it } from "vitest";
import { NEWS_ALERT_COUNT, NEWS_ALERT_GAPS, NEWS_ALERT_HOUR, newsAlertAskDue, newsAlertDays, softDelete } from "../src";
import { entry } from "./fixtures";

describe("소식 알림을 묻는 날", () => {
  const days = (...dates: string[]) => dates.map((d) => entry(d));

  it("AC-1 봉투를 보낸 날이 세 번째가 되는 날부터 묻고, 두 번째까지는 묻지 않는다", () => {
    expect(newsAlertAskDue(days("2026-11-01", "2026-11-02"), "2026-11-02")).toBe(false);
    expect(newsAlertAskDue(days("2026-11-01", "2026-11-02", "2026-11-05"), "2026-11-05")).toBe(true);
    expect(newsAlertAskDue(days("2026-11-01", "2026-11-02", "2026-11-05", "2026-11-06"), "2026-11-06")).toBe(true);
  });

  it("AC-1 오늘 봉투를 보내지 않았으면 묻지 않는다", () => {
    expect(newsAlertAskDue(days("2026-11-01", "2026-11-02", "2026-11-03"), "2026-11-04")).toBe(false);
  });

  it("AC-1 같은 날 여러 번 고쳐도 하루로 세고, 예시와 지운 기록은 세지 않는다", () => {
    const sample = entry("2026-11-01", 3, { isSample: true });
    const removed = softDelete(entry("2026-11-02"), new Date("2026-11-02T10:00:00.000Z"));
    expect(newsAlertAskDue([sample, removed, entry("2026-11-04"), entry("2026-11-04"), entry("2026-11-05")], "2026-11-05")).toBe(false);
  });

  it("AC-1 오늘 기분이 힘들어나 별로야면 묻지 않고 다음 봉투를 보낸 날로 미룬다", () => {
    const low = [entry("2026-11-01"), entry("2026-11-02"), entry("2026-11-03", 2)];
    expect(newsAlertAskDue(low, "2026-11-03")).toBe(false);
    expect(newsAlertAskDue([...low, entry("2026-11-04", 3)], "2026-11-04")).toBe(true);
  });
});

describe("소식 알림 날짜", () => {
  it("AC-3 저녁 8시에 보내고 간격은 1, 2, 3, 5, 8, 13일이다", () => {
    expect(NEWS_ALERT_HOUR).toBe(20);
    expect(NEWS_ALERT_GAPS).toEqual([1, 2, 3, 5, 8, 13]);
    expect(NEWS_ALERT_COUNT).toBe(7);
  });

  it("AC-3 8시 전이고 오늘 소식을 열지 않았으면 오늘부터 일곱 통이다", () => {
    expect(newsAlertDays({ today: "2026-12-07", hour: 19, openedToday: false })).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-10",
      "2026-12-13",
      "2026-12-18",
      "2026-12-26",
      "2027-01-08",
    ]);
  });

  it("AC-3 8시가 지났거나 오늘 소식을 열었으면 내일부터다", () => {
    expect(newsAlertDays({ today: "2026-12-07", hour: 20, openedToday: false })[0]).toBe("2026-12-08");
    expect(newsAlertDays({ today: "2026-12-07", hour: 9, openedToday: true })[0]).toBe("2026-12-08");
    expect(newsAlertDays({ today: "2026-12-31", hour: 21, openedToday: false })).toHaveLength(7);
  });
});
