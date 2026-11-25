import { createEntry, createSegment } from "@nobinobi/domain";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);
const evening = new Date(2026, 10, 24, 21);

async function recordMood(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
  return user;
}

describe("기록한 순간의 반응", () => {
  it("자란 길이를 화면 읽기로 알리고, 첫 목표를 넘으면 축하 창을 연다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    const dialog = await screen.findByRole("dialog", { name: "소시지만큼 길어졌어요" });
    expect(within(dialog).getByText("허리가 15cm가 됐어요")).toBeTruthy();
    expect(within(dialog).getByText("다음은 바게트(65cm)까지 가 봐요")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "계속 늘리기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("목표를 넘지 않으면 축하 창이 없다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 3 });
    const seed = { entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 })] };
    renderToday(createMemoryRepository(seed), evening);
    await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("레어 무늬가 나오면 무늬 이름과 함께 알린다", async () => {
    renderToday(createMemoryRepository(), evening, 0.1);
    await recordMood("최고야");
    expect(await screen.findByText("허리가 5cm 자랐어요. 레어 무늬가 나왔어요. 이번엔 하트")).toBeTruthy();
  });

  it("다른 탭의 기록으로 늘어난 마디에는 축하 창을 열지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening);
    await screen.findByRole("radio", { name: "좋아" });
    const deps = clockAt(evening);
    const entry = createEntry(deps, { mood: 4 });
    await repo.write({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 })] });
    await act(() => store.getState().reload());
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
