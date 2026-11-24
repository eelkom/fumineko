import { createEntry, createSegment } from "@nobinobi/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);

describe("오늘 화면 위쪽", () => {
  it("날짜, 최근 7일, 길이와 다음 목표를 보인다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 24, 9));
    expect(await screen.findByRole("heading", { name: "11월 24일 화요일" })).toBeTruthy();
    const week = screen.getByRole("list", { name: "최근 7일" });
    expect(within(week).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByText("허리 10cm")).toBeTruthy();
    expect(screen.getByText("소시지까지 5cm 남았어요")).toBeTruthy();
  });

  it("마디를 고르면 그날의 기분과 한 줄을 보인다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 2, note: "비가 왔다" });
    const segment = createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 2 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [segment] }), new Date(2026, 10, 24, 9));
    await userEvent.click(await screen.findByRole("button", { name: "1번째 마디, 전체 1개" }));
    expect(screen.getByText("비가 왔다").closest("p")?.textContent).toContain("별로야");
  });
});
