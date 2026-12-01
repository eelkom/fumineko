import { createEntry, createSegment } from "@fumineko/domain";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/test/clock";
import { renderToday } from "./testUtils";

const noon = new Date(2026, 10, 24, 12);
// 무대 하늘(밤이면 잠든 얼굴)은 기기 시각을 읽는다
const atClock = (now: Date) => {
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(now);
};
beforeEach(() => atClock(noon));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const face = () => document.querySelector("[data-layer=fill] [data-expression]")?.getAttribute("data-expression");

describe("FR-DOG-03 오늘 무대의 후미 표정", () => {
  it("AC-2 평소에는 기본 얼굴이고, 기분 우표를 고르면 그 기분 얼굴이 된다", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderToday(createMemoryRepository(), noon);
    await screen.findByRole("radio", { name: "별로야" });
    expect(face()).toBe("base");
    await user.click(screen.getByRole("radio", { name: "별로야" }));
    expect(face()).toBe("meh");
    await user.click(screen.getByRole("radio", { name: "최고야" }));
    expect(face()).toBe("great");
  });

  it("AC-2 보내면 쪽지를 건네는 동안 답장 얼굴이고, 건넨 뒤 평소 얼굴로 돌아온다", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderToday(createMemoryRepository(), noon);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(face()).toBe("reply");
    // 건네는 순간이 지나면 평소 얼굴로 돌아온다
    await waitFor(() => expect(face()).toBe("base"), { timeout: 2500 });
  });

  it("AC-2 힘들어를 보내면 웃는 답장 얼굴 대신 힘들어 얼굴이다", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderToday(createMemoryRepository(), noon);
    await user.click(await screen.findByRole("radio", { name: "힘들어" }));
    expect(face()).toBe("hard");
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(face()).toBe("hard");
    // 건넨 뒤에도 그날은 웃는 기본 얼굴로 돌아가지 않는다
    await new Promise((r) => setTimeout(r, 1500));
    expect(face()).toBe("hard");
  });

  it("AC-2 오늘은 쉬기를 누르면 쉬는 날 얼굴이다", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderToday(createMemoryRepository(), noon);
    await user.click(await screen.findByRole("button", { name: "오늘은 쉬기" }));
    expect(face()).toBe("rest");
  });

  it("AC-2 밤 늦게 열면 잠든 얼굴이다", async () => {
    const night = new Date(2026, 10, 24, 23);
    atClock(night);
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 3 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 })] }), night);
    await screen.findByRole("radio", { name: "좋아" });
    expect(face()).toBe("sleep");
  });
});
