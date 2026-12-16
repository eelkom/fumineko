import { chooseCharacter } from "@fumineko/domain";
import { act, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newsAlertInputsChanged } from "@/entities/newsAlert/newsAlert";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { NewsAlertScheduler } from "./NewsAlertScheduler";

const reschedule = vi.hoisted(() => vi.fn<(input: { newsOn: boolean; title: string; channelName: string }) => Promise<void>>(async () => undefined));
vi.mock("@/entities/newsAlert/newsAlert", async (original) => ({ ...(await original<typeof import("@/entities/newsAlert/newsAlert")>()), rescheduleNewsAlerts: reschedule }));
const foreground = vi.hoisted(() => ({ listener: null as (() => void) | null }));
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/platform/reportError", () => ({ reportError: reported }));
vi.mock("@/platform/appUpdate/nativeApp", () => ({
  capacitorApp: {
    onForeground: (listener: () => void) => {
      foreground.listener = listener;
      return () => (foreground.listener = null);
    },
  },
}));

function renderScheduler(profiles = createMemoryRepository()) {
  const store = createAppStore(profiles, clockAt(new Date(2026, 11, 7, 9)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <NewsAlertScheduler />
    </AppStoreProvider>,
  );
  return store;
}

afterEach(() => {
  cleanup();
  reschedule.mockReset();
  reschedule.mockResolvedValue(undefined);
  reported.mockClear();
});

describe("소식 알림 걸어 두기", () => {
  it("AC-4 앱을 열 때, 앞으로 돌아올 때, 답이나 오늘 소식이 바뀔 때 다시 건다", async () => {
    renderScheduler();
    await vi.waitFor(() => expect(reschedule).toHaveBeenCalled());
    const opened = reschedule.mock.calls.length;
    act(() => foreground.listener?.());
    expect(reschedule).toHaveBeenCalledTimes(opened + 1);
    act(() => newsAlertInputsChanged());
    expect(reschedule).toHaveBeenCalledTimes(opened + 2);
  });

  it("AC-5 제목은 늘 후미가 봉투를 두고 갔다는 한 줄이다. 예전에 고른 짝꿍이 저장돼 있어도 같다", async () => {
    renderScheduler();
    await vi.waitFor(() => expect(reschedule.mock.calls.at(-1)?.[0]).toEqual({ newsOn: true, title: "후미가 봉투를 두고 갔어", channelName: "후미의 소식" }));
    cleanup();
    const deps = clockAt(new Date(2026, 11, 1, 9));
    renderScheduler(createMemoryRepository({ profiles: [chooseCharacter(undefined, "pote", deps)] }));
    await vi.waitFor(() => expect(reschedule.mock.calls.at(-1)?.[0].title).toBe("후미가 봉투를 두고 갔어"));
  });

  it("AC-4 소식 받기를 끄면 꺼진 상태로 다시 건다", async () => {
    const store = renderScheduler();
    await vi.waitFor(() => expect(reschedule.mock.calls.at(-1)?.[0].newsOn).toBe(true));
    await act(() => store.getState().setNewsEnabled(false));
    await vi.waitFor(() => expect(reschedule.mock.calls.at(-1)?.[0].newsOn).toBe(false));
  });

  it("다시 걸기가 실패하면 오류로 알리고 화면에는 아무것도 바꾸지 않는다", async () => {
    reschedule.mockRejectedValue(new Error("schedule failed"));
    renderScheduler();
    await vi.waitFor(() => expect(reported).toHaveBeenCalledWith(new Error("schedule failed")));
  });
});
