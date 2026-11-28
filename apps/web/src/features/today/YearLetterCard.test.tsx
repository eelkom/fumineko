import { createEntry, createSegment, setYearLettersEnabled, type Mood } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);
const today = new Date(2026, 10, 26, 9);
const letterRegion = () => screen.queryByRole("region", { name: "1년 전 편지" });

function lastYear(day: Date, mood: Mood, extra: { note?: string; yearLetter?: boolean } = {}) {
  const deps = clockAt(day);
  const entry = createEntry(deps, { mood, ...extra });
  return { entry, segment: createSegment(deps, { source: "daily_entry", refId: entry.id, mood }) };
}
const repoWith = (...records: ReturnType<typeof lastYear>[]) =>
  createMemoryRepository({ entries: records.map((r) => r.entry), segments: records.map((r) => r.segment) });

describe("1년 배달 날", () => {
  it("AC-1 AC-3 1년 전 오늘 편지가 회상 자리에 오고 일주일 전 회상은 쉬며, 열면 그날 날짜, 기분, 한 줄이 보이고 닫으면 접힌다", async () => {
    const year = lastYear(new Date(2025, 10, 26, 21), 4, { note: "붕어빵을 나눠 먹었다" });
    const week = lastYear(new Date(2026, 10, 19, 21), 3, { note: "바람이 차가워졌다" });
    renderToday(repoWith(year, week), today);
    const card = await screen.findByRole("region", { name: "1년 전 편지" });
    expect(within(card).getByText("후미가 1년 전 편지를 갖다줬어요")).toBeTruthy();
    expect(within(card).getByText("일 년 전 네가 맡긴 거야. 나는 안 열어 봤어.")).toBeTruthy();
    expect(screen.queryByText("바람이 차가워졌다")).toBeNull();
    const user = userEvent.setup();
    await user.click(within(card).getByRole("button", { name: "열어 보기" }));
    expect(within(card).getByText("2025.11.26 좋아", { normalizer: (s) => s.replace(/\s+/g, " ") })).toBeTruthy();
    expect(within(card).getByText("붕어빵을 나눠 먹었다")).toBeTruthy();
    expect(within(card).getByText("다 읽었으면 다시 접어 둘게.")).toBeTruthy();
    await user.click(within(card).getByRole("button", { name: "닫기" }));
    expect(letterRegion()).toBeNull();
  });

  it("AC-1 기분을 골라도 카드는 남고, 나중에 열기로 접어도 그날 다시 열면 다시 온다", async () => {
    const repo = repoWith(lastYear(new Date(2025, 10, 26, 21), 5));
    renderToday(repo, today);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "그럭저럭" }));
    const card = letterRegion()!;
    expect(card).toBeTruthy();
    await user.click(within(card).getByRole("button", { name: "나중에 열기" }));
    expect(letterRegion()).toBeNull();
    cleanup();
    renderToday(repo, today);
    expect(await screen.findByRole("region", { name: "1년 전 편지" })).toBeTruthy();
  });

  it("AC-3 한 줄 없이 남긴 날의 편지는 기분만 남겼다고 보인다", async () => {
    renderToday(repoWith(lastYear(new Date(2025, 10, 26, 21), 2)), today);
    const user = userEvent.setup();
    await user.click(within(await screen.findByRole("region", { name: "1년 전 편지" })).getByRole("button", { name: "열어 보기" }));
    expect(within(letterRegion()!).getByText("우표만 붙여 보냈어요")).toBeTruthy();
  });

  it("AC-2 힘들어 날 기록은 1년 뒤 받기를 켰을 때만 온다", async () => {
    renderToday(repoWith(lastYear(new Date(2025, 10, 26, 21), 1, { note: "힘들었다" })), today);
    await screen.findByRole("radio", { name: "좋아" });
    expect(letterRegion()).toBeNull();
    cleanup();
    renderToday(repoWith(lastYear(new Date(2025, 10, 26, 21), 1, { note: "힘들었다", yearLetter: true })), today);
    expect(await screen.findByRole("region", { name: "1년 전 편지" })).toBeTruthy();
  });

  it("AC-4 1년 배달을 끄면 오지 않는다", async () => {
    const year = lastYear(new Date(2025, 10, 26, 21), 4, { note: "붕어빵" });
    const repo = createMemoryRepository({ entries: [year.entry], segments: [year.segment], profiles: [setYearLettersEnabled(undefined, false, clockAt(today))] });
    renderToday(repo, today);
    await screen.findByRole("radio", { name: "좋아" });
    expect(letterRegion()).toBeNull();
    // 회상 규칙은 그대로라 1년 전 한 줄이 회상으로 보인다
    expect(screen.getByText("붕어빵")).toBeTruthy();
  });

  it("AC-5 오는 날 무대에 봉투가 놓인다", async () => {
    renderToday(repoWith(lastYear(new Date(2025, 10, 26, 21), 4)), today);
    const stage = await screen.findByRole("region", { name: "지금까지 자란 허리" });
    expect(stage.querySelector("svg[data-year-letter]")).toBeTruthy();
  });

  it("AC-4 1년 배달을 끈 사람은 첫날 약속 쪽지를 받지 않고 힘들어 날 1년 뒤 받기도 보이지 않는다", async () => {
    renderToday(createMemoryRepository({ profiles: [setYearLettersEnabled(undefined, false, clockAt(today))] }), today);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "힘들어" }));
    expect(screen.queryByRole("switch", { name: "이 편지도 1년 뒤에 받을래요" })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(screen.queryByText("첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.")).toBeNull();
  });

  it("AC-1 나중에 열기를 누르면 초점이 카드 앞의 누를 곳으로 옮겨 가고 사라지지 않는다", async () => {
    renderToday(repoWith(lastYear(new Date(2025, 10, 26, 21), 4)), today);
    const user = userEvent.setup();
    const card = await screen.findByRole("region", { name: "1년 전 편지" });
    await user.click(within(card).getByRole("button", { name: "나중에 열기" }));
    await new Promise((r) => requestAnimationFrame(r));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("위기 신호가 보인 날에는 편지가 오지 않는다", async () => {
    const year = lastYear(new Date(2025, 10, 26, 21), 4, { note: "붕어빵" });
    const crisis = lastYear(new Date(2026, 10, 26, 8), 1, { note: "죽고 싶어" });
    renderToday(repoWith(year, crisis), today);
    await screen.findByRole("region", { name: "힘들 때 연락할 곳" });
    expect(letterRegion()).toBeNull();
  });
});
