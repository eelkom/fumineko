import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { LAUNCH_READY_HANDLER, LaunchReady } from "./LaunchReady";

const ready = vi.fn();
const frames = () => new Promise((resolve) => setTimeout(resolve, 80));

beforeEach(() => vi.stubGlobal("webkit", { messageHandlers: { [LAUNCH_READY_HANDLER]: { postMessage: ready } } }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  ready.mockReset();
});

describe("LaunchReady", () => {
  it.each([
    { title: "첫 화면", broken: false },
    { title: "기록을 읽지 못했다는 안내", broken: true },
  ])("AC-3 로딩 뼈대 동안에는 알리지 않고, 뼈대가 $title(으)로 바뀌면 한 번만 알린다", async ({ broken }) => {
    const repo = createMemoryRepository();
    let finishRead = () => {};
    const reading = new Promise<void>((resolve) => (finishRead = resolve));
    const getAll = repo.segments.getAll.bind(repo.segments);
    vi.spyOn(repo.segments, "getAll").mockImplementation(async () => {
      await reading;
      if (broken) throw new Error("읽기 실패");
      return getAll();
    });
    const store = createAppStore(repo, { now: () => new Date(2026, 10, 24, 9), uuid: () => crypto.randomUUID() });
    renderWithIntl(
      <>
        <AppStoreProvider store={store}>
          <p>오늘</p>
        </AppStoreProvider>
        <LaunchReady />
      </>,
    );
    await frames();
    expect(screen.getByText("기록을 불러오고 있어요")).toBeTruthy();
    expect(ready).not.toHaveBeenCalled();

    finishRead();
    expect(await (broken ? screen.findByRole("alert") : screen.findByText("오늘"))).toBeTruthy();
    await expect.poll(() => ready.mock.calls.length).toBe(1);

    const again = document.createElement("div");
    again.setAttribute("aria-busy", "true");
    document.body.append(again);
    await frames();
    again.remove();
    await frames();
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it("AC-3 처음부터 뼈대가 없는 화면(오류 안내, 새 버전 안내)이면 바로 알린다", async () => {
    renderWithIntl(<LaunchReady />);
    await expect.poll(() => ready.mock.calls.length).toBe(1);
  });

  it("AC-7 Android 앱에는 window에 둔 받는 쪽으로 알린다", async () => {
    vi.unstubAllGlobals();
    vi.stubGlobal(LAUNCH_READY_HANDLER, { postMessage: ready });
    renderWithIntl(<LaunchReady />);
    await expect.poll(() => ready.mock.calls.length).toBe(1);
  });

  it("받는 쪽이 없으면 조용히 지나간다", async () => {
    vi.unstubAllGlobals();
    renderWithIntl(<LaunchReady />);
    await frames();
    expect(ready).not.toHaveBeenCalled();
  });
});
