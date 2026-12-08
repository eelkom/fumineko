import type { DayCell } from "@fumineko/domain";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DayStamp } from "./DayStamp";

afterEach(cleanup);

function draw(cell: DayCell) {
  const { container } = render(<DayStamp cell={cell} />);
  return container;
}

describe("담장 달력 하루 우표(DayStamp)", () => {
  it("AC-1 오지 않은 날은 날짜 숫자가 있는 빈 우표 틀이다", () => {
    const c = draw({ date: "2026-11-29", state: "future" });
    const frame = c.querySelector<HTMLElement>("[data-stamp]");
    expect(frame?.dataset.stamp).toBe("empty");
    expect(frame?.dataset.size).toBe("M");
    expect(frame?.querySelector<HTMLElement>("[data-day]")?.dataset.day).toBe("29");
  });

  it("AC-1 기록 전 오늘은 빈 우표 틀 위에 날짜 밑줄을 둔다", () => {
    const c = draw({ date: "2026-11-28", state: "today" });
    const frame = c.querySelector<HTMLElement>("[data-stamp]");
    expect(frame?.dataset.stamp).toBe("empty");
    const day = frame?.querySelector<HTMLElement>("[data-day]");
    expect(day?.dataset.day).toBe("28");
    expect(day?.className).toMatch(/today/);
  });

  it("AC-3 후미가 오기 전 날은 우표 없이 흐린 날짜 숫자 그대로다", () => {
    const c = draw({ date: "2026-11-02", state: "before" });
    expect(c.querySelector("[data-stamp]")).toBeNull();
    expect(c.querySelector<HTMLElement>("[data-day]")?.dataset.day).toBe("2");
  });

  it("AC-3 기록한 날은 기분 우표, 쉰 날은 달 우표 그대로다", () => {
    expect(draw({ date: "2026-11-26", state: "recorded", mood: 3 }).querySelector<HTMLElement>("[data-stamp]")?.dataset.stamp).toBe("3");
    cleanup();
    expect(draw({ date: "2026-11-25", state: "rested" }).querySelector<HTMLElement>("[data-stamp]")?.dataset.stamp).toBe("rest");
  });
});
