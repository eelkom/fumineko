import fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod/mini";
import { addDays, addMonths, daysBetween, isLocalDate, localDateAtHour, localDateSchema, localDateToDate, toLocalDate, weekdayMon0 } from "../src";

const date = fc
  .date({ min: new Date(Date.UTC(1970, 0, 1)), max: new Date(Date.UTC(2200, 0, 1)), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10));
/** 도메인은 Node 타입을 들이지 않으므로 테스트에서만 시간대를 바꾼다. */
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const ORIGINAL_TZ = env.TZ;
afterEach(() => {
  env.TZ = ORIGINAL_TZ;
});

describe("localDate", () => {
  it("isLocalDate는 있는 날짜의 YYYY-MM-DD만 받고, zod의 ISO 날짜 검사와 같은 답을 낸다", () => {
    const iso = z.iso.date();
    expect(["2026-11-26", "2024-02-29", "2026-12-31", "0000-02-29"].map(isLocalDate)).toEqual([true, true, true, true]);
    expect(["2026-02-29", "2026-13-01", "2026-11-31", "2026-1-05", "26-11-26", "2026-11-26T00:00", "", "1900-02-29"].map(isLocalDate)).toEqual(Array(8).fill(false));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 9999 }), fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 99 }), fc.string({ maxLength: 12 }), (y, m, d, s) => {
        const shaped = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        for (const v of [shaped, s]) expect([isLocalDate(v), localDateSchema.safeParse(v).success]).toEqual([iso.safeParse(v).success, iso.safeParse(v).success]);
      }),
      { numRuns: 2000 },
    );
  });

  it("월말·윤일·연말을 넘는다", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("daysBetween은 두 날 사이의 날 수를 달력으로 세고, 거꾸로 세면 음수다", () => {
    expect(daysBetween("2026-11-17", "2026-11-24")).toBe(7);
    expect(daysBetween("2026-11-24", "2026-11-24")).toBe(0);
    expect(daysBetween("2026-11-24", "2026-11-22")).toBe(-2);
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    // 서머타임이 있는 시간대에서도 하루는 하루다
    env.TZ = "America/New_York";
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    fc.assert(
      fc.property(date, fc.integer({ min: -800, max: 800 }), (d, n) => {
        expect(daysBetween(d, addDays(d, n))).toBe(n);
      }),
    );
  });

  it("한 달 전·1년 전은 그 달의 말일을 넘지 않는다", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonths("2026-05-31", -1)).toBe("2026-04-30");
    expect(addMonths("2024-02-29", -12)).toBe("2023-02-28");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
  });

  it("addDays는 되돌리면 제자리고, 한 달 전은 늘 앞선 달이다", () => {
    fc.assert(fc.property(date, fc.integer({ min: -800, max: 800 }), (d, n) => addDays(addDays(d, n), -n) === d));
    fc.assert(
      fc.property(date, (d) => {
        const prev = addMonths(d, -1);
        return prev < d && prev.slice(0, 7) === addDays(`${d.slice(0, 7)}-01`, -1).slice(0, 7);
      }),
    );
  });

  it("서머타임이 바뀌는 날에도 자정 직전·직후가 다른 날이다", () => {
    for (const tz of ["America/New_York", "Europe/London", "Asia/Seoul", "Pacific/Auckland"]) {
      env.TZ = tz;
      expect(toLocalDate(new Date(2026, 2, 8, 23, 59, 59))).toBe("2026-03-08");
      expect(toLocalDate(new Date(2026, 2, 9, 0, 0, 0))).toBe("2026-03-09");
      expect(toLocalDate(new Date(2026, 9, 25, 0, 30))).toBe("2026-10-25");
      expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    }
  });

  it("형식이 틀린 날짜는 거부한다", () => {
    expect(() => addDays("2026/11/24", 1)).toThrow(RangeError);
  });

  it("화면용 Date로 바꿔도 같은 날짜로 돌아온다", () => {
    for (const tz of ["America/Sao_Paulo", "Asia/Seoul", "Pacific/Auckland"]) {
      env.TZ = tz;
      fc.assert(fc.property(date, (d) => toLocalDate(localDateToDate(d)) === d), { numRuns: 200 });
    }
  });

  it("주는 월요일에 시작한다", () => {
    expect(weekdayMon0("2026-11-23")).toBe(0);
    expect(weekdayMon0("2026-11-29")).toBe(6);
  });

  it("localDateAtHour는 그 날짜의 기기 시간대 그 시각이다", () => {
    const at = localDateAtHour("2026-12-02", 17);
    expect(toLocalDate(at)).toBe("2026-12-02");
    expect(at.getHours()).toBe(17);
    expect(localDateAtHour("2026-12-02", 0).getHours()).toBe(0);
  });
});
