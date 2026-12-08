import type { DayCell } from "@fumineko/domain";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DayStamp } from "./DayStamp";

afterEach(cleanup);

function draw(cell: DayCell, isToday = false) {
  const { container } = render(<DayStamp cell={cell} isToday={isToday} />);
  return { stamp: container.querySelector<HTMLElement>("[data-stamp]"), day: container.querySelector<HTMLElement>("[data-day]")! };
}

describe("담장 달력 하루 칸(DayStamp)", () => {
  it("AC-3 날짜 숫자는 우표 위가 아니라 우표 앞(위쪽)에 따로 있다", () => {
    const { stamp, day } = draw({ date: "2026-11-26", state: "recorded", mood: 3 });
    expect(day.dataset.day).toBe("26");
    expect(stamp?.contains(day)).toBe(false);
    expect(day.compareDocumentPosition(stamp!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("AC-3 기록한 날은 기분 우표, 쉰 날과 지나간 빈 날은 달 우표이고 숫자는 진한 색이다", () => {
    const recorded = draw({ date: "2026-11-26", state: "recorded", mood: 3 });
    expect([recorded.stamp?.dataset.stamp, recorded.day.dataset.tone]).toEqual(["3", "past"]);
    cleanup();
    const rested = draw({ date: "2026-11-25", state: "rested" });
    expect([rested.stamp?.dataset.stamp, rested.day.dataset.tone]).toEqual(["rest", "past"]);
  });

  it("AC-3 다가올 날은 빈 우표 틀에 흐린 숫자다", () => {
    const { stamp, day } = draw({ date: "2026-11-29", state: "future" });
    expect([stamp?.dataset.stamp, stamp?.dataset.size, day.dataset.tone]).toEqual(["empty", "M", "faint"]);
  });

  it("AC-3 후미가 오기 전 날은 우표 없이 흐린 숫자만 있다", () => {
    const { stamp, day } = draw({ date: "2026-11-02", state: "before" });
    expect(stamp).toBeNull();
    expect([day.dataset.day, day.dataset.tone]).toEqual(["2", "faint"]);
  });

  it("AC-3 오늘은 기록 전이면 빈 우표 틀, 기록했거나 쉬었으면 그 우표이고, 어느 쪽이든 숫자가 오늘 표시(굵은 숫자와 갈색 막대)다", () => {
    const before = draw({ date: "2026-11-28", state: "today" }, true);
    expect([before.stamp?.dataset.stamp, before.day.dataset.tone]).toEqual(["empty", "today"]);
    cleanup();
    const recorded = draw({ date: "2026-11-28", state: "recorded", mood: 4 }, true);
    expect([recorded.stamp?.dataset.stamp, recorded.day.dataset.tone]).toEqual(["4", "today"]);
    cleanup();
    const rested = draw({ date: "2026-11-28", state: "rested" }, true);
    expect([rested.stamp?.dataset.stamp, rested.day.dataset.tone]).toEqual(["rest", "today"]);
  });
});
