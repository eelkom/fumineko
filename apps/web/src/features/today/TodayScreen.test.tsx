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

describe("최근 7일에서 그날로 가기", () => {
  it("기록한 날을 누르면 그날 마디를 고르고, 기록 없는 날은 누를 수 없다", async () => {
    const mon = clockAt(new Date(2026, 10, 23, 21));
    const sun = clockAt(new Date(2026, 10, 22, 21));
    const e1 = createEntry(sun, { mood: 5, note: "일요일 산책" });
    const e2 = createEntry(mon, { mood: 2, note: "월요일 비" });
    renderToday(
      createMemoryRepository({
        entries: [e1, e2],
        segments: [createSegment(sun, { source: "daily_entry", refId: e1.id, mood: 5 }), createSegment(mon, { source: "daily_entry", refId: e2.id, mood: 2 })],
      }),
      new Date(2026, 10, 24, 9),
    );
    const week = await screen.findByRole("list", { name: "최근 7일" });
    expect(within(week).getAllByRole("button")).toHaveLength(2);
    await userEvent.click(within(week).getByRole("button", { name: /11월 22일.*최고야/ }));
    expect(screen.getByText("일요일 산책").closest("p")?.textContent).toContain("최고야");
    await userEvent.click(within(week).getByRole("button", { name: /11월 23일.*별로야/ }));
    expect(screen.getByText("월요일 비")).toBeTruthy();
    expect(screen.queryByText("일요일 산책")).toBeNull();
  });
});
