import { createEntry, createSegment, setNotesEnabled } from "@nobinobi/domain";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);
const evening = new Date(2026, 10, 24, 21);
/** 버스(12m) 바로 앞. 집중 마디 239개면 1195cm이고 한 번 기록하면 버스를 넘는다 */
const nearBus = () => {
  const deps = clockAt(new Date(2026, 10, 1, 9));
  return { segments: Array.from({ length: 239 }, () => createSegment(deps, { source: "focus_timer" })) };
};

async function recordMood(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
  return user;
}

describe("기록한 순간의 반응", () => {
  it("AC-5 작은 목표(소시지)는 쪽지 아래 한 줄로만 알리고 창을 열지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(await screen.findByText("허리가 소시지만큼 길어졌어요")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-5 큰 목표(버스)는 쪽지를 편 뒤에 축하 창 하나만 연다", async () => {
    renderToday(createMemoryRepository(nearBus()), evening);
    const user = await recordMood("좋아");
    const note = await screen.findByRole("button", { name: /쪽지가 왔어요/ });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(note);
    const dialog = await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" });
    expect(within(dialog).getByText("허리가 12m가 됐어요")).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await user.click(within(dialog).getByRole("button", { name: "계속 늘리기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-6 쪽지를 껐으면 큰 목표 축하 창이 바로 열린다", async () => {
    const seed = nearBus();
    renderToday(createMemoryRepository({ ...seed, profiles: [setNotesEnabled(undefined, false, clockAt(evening))] }), evening);
    await recordMood("좋아");
    expect(await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /쪽지가 왔어요/ })).toBeNull();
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
