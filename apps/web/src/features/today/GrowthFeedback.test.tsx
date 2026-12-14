import { createEntry, createSegment, setNotesEnabled } from "@fumineko/domain";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const growthHaptic = vi.hoisted(() => vi.fn());
vi.mock("@/platform/haptics", () => ({ growthHaptic }));

afterEach(() => {
  cleanup();
  growthHaptic.mockReset();
});
const evening = new Date(2026, 10, 24, 21);
/**
 * 버스(12m) 바로 앞 허리를 그리는 시험의 시간 제한. 마디 239개 우표를 jsdom에 그리는 데 혼자 돌려도 시험 하나에 0.2~0.4초가 든다.
 * 다른 빌드와 함께 돌아 부하 평균이 20을 넘으면 10배 넘게 느려져(혼자 0.58초이던 시험이 5초를 넘은 기록이 있다) 기본 5초는 여유가 없다.
 * 이 비용은 장면이 정한 몫이라 이 시험들만 넉넉히 둔다
 */
const BIG_WAIST_MS = 15_000;
/** 버스(12m) 바로 앞. 집중 마디 239개면 1195cm이고 한 번 기록하면 버스를 넘는다 */
const nearBus = () => {
  const deps = clockAt(new Date(2026, 10, 1, 9));
  return { segments: Array.from({ length: 239 }, () => createSegment(deps, { source: "focus_timer" })) };
};

async function recordMood(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  return user;
}

describe("기록한 순간의 반응", () => {
  it("AC-5 작은 목표(연필)는 무대 캡션의 오늘 변화 문장으로만 알리고 창을 열지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "지금까지 자란 허리" })).getByText("연필만큼 길어졌어요")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-5 큰 목표(버스)는 답장 시트를 닫은 뒤에 축하 창 하나만 연다", async () => {
    renderToday(createMemoryRepository(nearBus()), evening);
    const user = await recordMood("좋아");
    const note = await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(note);
    expect(screen.queryByRole("dialog", { name: "버스만큼 길어졌어요" })).toBeNull();
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    const dialog = await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await user.click(within(dialog).getByRole("button", { name: "고마워" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  }, BIG_WAIST_MS);

  it("AC-6 큰 목표 축하는 최고야 얼굴, 지금 허리, 다음 목표까지 남은 길이 한 줄, 고마워 버튼 하나다", async () => {
    renderToday(createMemoryRepository({ ...nearBus(), profiles: [setNotesEnabled(undefined, false, clockAt(evening))] }), evening);
    await recordMood("힘들어");
    const dialog = await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" });
    expect(dialog.querySelector("[data-expression]")?.getAttribute("data-expression")).toBe("great");
    expect(within(dialog).getByText("허리 12m")).toBeTruthy();
    // 고래(25m)까지 13m 남았다
    expect(within(dialog).getByText("다음에 만날 건 고래예요. 13m 앞이에요.")).toBeTruthy();
    expect(within(dialog).getAllByRole("button").map((b) => b.textContent)).toEqual(["고마워"]);
  }, BIG_WAIST_MS);

  it("AC-6 쪽지를 껐으면 큰 목표 축하 창이 바로 열린다", async () => {
    const seed = nearBus();
    renderToday(createMemoryRepository({ ...seed, profiles: [setNotesEnabled(undefined, false, clockAt(evening))] }), evening);
    await recordMood("좋아");
    expect(await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /답장이 왔어요/ })).toBeNull();
  }, BIG_WAIST_MS);

  it("목표를 넘지 않으면 축하 창이 없다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 3 });
    const seed = { entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 })] };
    renderToday(createMemoryRepository(seed), evening);
    await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-3 무늬는 뽑지 않아 길이만 알리고 레어 알림이 없다", async () => {
    renderToday(createMemoryRepository(), evening);
    await recordMood("최고야");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(screen.queryByText(/레어|에픽/)).toBeNull();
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

describe("마디가 자랄 때의 햅틱", () => {
  it("AC-1 이 화면에서 봉투를 보내 마디가 늘면 한 번 울린다", async () => {
    renderToday(createMemoryRepository(), evening);
    await recordMood("좋아");
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(growthHaptic).toHaveBeenCalledOnce();
  });

  it("AC-2 처음 읽어 온 마디에는 울리지 않고, 큰 목표 축하까지 지나도 한 사건에 한 번만 울린다", async () => {
    renderToday(createMemoryRepository(nearBus()), evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(growthHaptic).not.toHaveBeenCalled();
    const user = await recordMood("좋아");
    await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    await user.click(within(await screen.findByRole("dialog", { name: "버스만큼 길어졌어요" })).getByRole("button", { name: "고마워" }));
    expect(growthHaptic).toHaveBeenCalledOnce();
  }, BIG_WAIST_MS);

  it("AC-2 보낸 날 기록을 고쳐 마디가 늘지 않으면 다시 울리지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await recordMood("별로야");
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    const sheet = await screen.findByRole("dialog", { name: "오늘 봉투 고치기" });
    await user.click(within(sheet).getByRole("radio", { name: "최고야" }));
    await user.click(within(sheet).getByRole("button", { name: "고친 기록 저장" }));
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 최고야" })).toBeTruthy();
    expect(growthHaptic).toHaveBeenCalledOnce();
  });

  it("AC-2 다른 탭의 기록으로 늘어난 마디에는 울리지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening);
    await screen.findByRole("radio", { name: "좋아" });
    const deps = clockAt(evening);
    const entry = createEntry(deps, { mood: 4 });
    await repo.write({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 })] });
    await act(() => store.getState().reload());
    expect(await screen.findByText("허리가 5cm 자랐어요")).toBeTruthy();
    expect(growthHaptic).not.toHaveBeenCalled();
  });
});
