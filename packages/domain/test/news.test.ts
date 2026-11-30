import { describe, expect, it } from "vitest";
import { addDays, NEWS_IDS, newsEnabled, newsFor, newsWaiting, setNewsEnabled } from "../src";

const deps = { now: () => new Date("2026-11-28T12:00:00.000Z") };

describe("후미의 소식", () => {
  it("AC-1 봉투를 보냈는지와 상관없이 하루 한 통이고, 같은 날에는 늘 같은 소식이다", () => {
    expect(newsFor("2026-11-28")).toBe(newsFor("2026-11-28"));
    expect(NEWS_IDS).toContain(newsFor("2026-11-28"));
    expect(newsFor("2026-11-28")).toBe(newsFor("2026-11-28"));
  });

  it("AC-1 이어진 날에는 같은 소식이 연달아 오지 않는다(10년)", () => {
    let day = "2026-01-01";
    for (let i = 0; i < 3650; i++) {
      const next = addDays(day, 1);
      expect(newsFor(next), next).not.toBe(newsFor(day));
      day = next;
    }
  });

  it("AC-2 AC-3 그날 연 소식은 그날 다시 오지 않고, 열지 않은 날이 쌓여도 오늘 한 통만 와 있다", () => {
    expect(newsWaiting(null, "2026-11-28")).toBe(true);
    expect(newsWaiting("2026-11-28", "2026-11-28")).toBe(false);
    expect(newsWaiting("2026-11-20", "2026-11-28")).toBe(true);
  });

  it("AC-5 설정에서 끄고 켤 수 있고, 처음에는 켜져 있다", () => {
    expect(newsEnabled([])).toBe(true);
    const off = setNewsEnabled(undefined, false, deps);
    expect(newsEnabled([off])).toBe(false);
    const on = setNewsEnabled(off, true, deps);
    expect(newsEnabled([on])).toBe(true);
    expect(on).not.toHaveProperty("newsOff");
  });

  it("AC-6 공개 기준인 30장 이상의 소식이 있다", () => {
    expect(NEWS_IDS.length).toBeGreaterThanOrEqual(30);
  });
});
