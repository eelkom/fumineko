import { createEntry, createSegment, type Mood } from "@nobinobi/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

const reported = vi.hoisted(() => [] as unknown[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: unknown) => reported.push(e) }));

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const evening = new Date(2026, 10, 26, 21);

async function record(mood: string, note?: string) {
  const user = userEvent.setup();
  if (note) await user.type(await screen.findByRole("textbox", { name: "한 줄 기록" }), note);
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
  return user;
}
const seeded = (days: { daysAgo: number; mood: Mood }[]) => {
  const entries = days.map(({ daysAgo, mood }) => createEntry(clockAt(new Date(2026, 10, 26 - daysAgo, 21)), { mood }));
  const segments = entries.map((e) => createSegment(clockAt(evening), { source: "daily_entry", refId: e.id, mood: e.mood }));
  return createMemoryRepository({ entries, segments });
};

describe("힘든 신호에는 도움받을 곳", () => {
  it.each(["오늘은 죽고 싶다", "もう死にたい", "I want to die"])("AC-1 '%s'를 남기면 쪽지 대신 안내 카드가 보인다", async (note) => {
    renderToday(createMemoryRepository(), evening);
    await record("힘들어", note);
    const card = await screen.findByRole("region", { name: "힘들 때 연락할 곳" });
    expect(within(card).getByText("많이 힘들구나. 말해 줘서 고마워.")).toBeTruthy();
    expect(within(card).getByRole("link", { name: "109에 전화하기" }).getAttribute("href")).toBe("tel:109");
    expect(screen.queryByRole("region", { name: "오늘의 쪽지" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-1 일상 문장이면 평소처럼 쪽지가 온다", async () => {
    renderToday(createMemoryRepository(), evening);
    await record("좋아", "웃겨 죽겠다");
    expect(await screen.findByRole("button", { name: /쪽지가 왔어요/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "힘들 때 연락할 곳" })).toBeNull();
  });

  it("AC-2 안내 카드를 그려도 네트워크와 오류 보고를 부르지 않는다", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    reported.length = 0;
    renderToday(createMemoryRepository(), evening);
    await record("힘들어", "죽고 싶어");
    await screen.findByRole("region", { name: "힘들 때 연락할 곳" });
    expect(fetch).not.toHaveBeenCalled();
    expect(reported).toEqual([]);
  });

  it("AC-3 힘들어를 3일 이어 고르면 한 번 부드럽게 알리고, 다시 열면 알리지 않는다", async () => {
    const repo = seeded([
      { daysAgo: 2, mood: 1 },
      { daysAgo: 1, mood: 1 },
    ]);
    renderToday(repo, evening);
    const user = await record("힘들어");
    expect(await screen.findByText(/힘든 날이 이어지고 있네요/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "연락할 곳 보기" }));
    expect(screen.getByRole("link", { name: "109에 전화하기" })).toBeTruthy();
    cleanup();
    renderToday(repo, evening);
    await screen.findByRole("button", { name: "고치기" });
    expect(screen.queryByText(/힘든 날이 이어지고 있네요/)).toBeNull();
  });

  it("AC-3 이틀만 이어졌으면 알리지 않는다", async () => {
    renderToday(seeded([{ daysAgo: 1, mood: 1 }]), evening);
    await record("힘들어");
    await screen.findByRole("button", { name: "고치기" });
    expect(screen.queryByText(/힘든 날이 이어지고 있네요/)).toBeNull();
  });
});
