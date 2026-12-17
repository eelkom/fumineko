import type { WidgetSnapshot } from "@fumineko/contracts/widget";
import { messages } from "@fumineko/i18n";
import { act, cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { WidgetSync } from "./WidgetSync";

const save = vi.hoisted(() => vi.fn<(json: string) => Promise<void>>(async () => undefined));
vi.mock("@/platform/widget/widgetBridge", () => ({ widgetBridge: { save } }));
const regularStatus = vi.hoisted(() => ({ current: { regular: false, paid: false, known: true, source: null as "store" | "account" | null, until: null as Date | null } }));
vi.mock("@/entities/dangol/useRegular", () => ({ useRegularStatus: () => regularStatus.current }));
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/platform/reportError", () => ({ reportError: reported }));

const last = (): WidgetSnapshot => JSON.parse(save.mock.calls.at(-1)![0]) as WidgetSnapshot;

async function renderSync() {
  const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 11, 8, 9)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <WidgetSync />
    </AppStoreProvider>,
  );
  await vi.waitFor(() => expect(save).toHaveBeenCalled());
  return { store };
}

afterEach(() => {
  cleanup();
  save.mockReset();
  save.mockResolvedValue(undefined);
  reported.mockClear();
  regularStatus.current = { regular: false, paid: false, known: true, source: null, until: null };
});

describe("위젯에 자료 넘기기", () => {
  it("AC-7 앱을 열면 오늘부터 2주 치를 넘긴다", async () => {
    await renderSync();
    const snapshot = last();
    expect(snapshot.days[0]!.date).toBe("2026-12-08");
    expect(snapshot.days).toHaveLength(14);
    expect(snapshot.days[0]!.fumi.state).toBe("waiting");
  });

  it("AC-8 봉투를 보내고, 고치고, 쉬기를 누르면 곧바로 다시 넘긴다", async () => {
    const { store } = await renderSync();
    await act(() => store.getState().restToday());
    await vi.waitFor(() => expect(last().days[0]!.fumi.state).toBe("rested"));
    await act(() => store.getState().unrestToday());
    const sent = await act(() => store.getState().addEntry({ mood: 2 }));
    await vi.waitFor(() => expect(last().days[0]!.fumi).toMatchObject({ state: "sent", stamp: "mood2" }));
    if (!sent.ok) throw new Error("기록하지 못했다");
    await act(() => store.getState().editEntry(sent.entry.id, { mood: 5 }));
    await vi.waitFor(() => expect(last().days[0]!.fumi.stamp).toBe("mood5"));
  });

  it("FR-WIDGET-06 AC-7 단골인지 아직 모르는 동안에는 넘기지 않고, 알면 단골 여부와 끝나는 시각을 넘긴다", async () => {
    regularStatus.current = { regular: false, paid: false, known: false, source: null, until: null };
    const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 11, 8, 9)));
    renderWithIntl(
      <AppStoreProvider store={store}>
        <WidgetSync />
      </AppStoreProvider>,
    );
    await vi.waitFor(() => expect(store.getState().status).toBe("ready"));
    await act(async () => undefined);
    expect(save).not.toHaveBeenCalled();
    regularStatus.current = { regular: true, paid: false, known: true, source: "account", until: new Date("2026-12-20T09:30:00Z") };
    // 스토어에 단골 답이 오면 화면이 다시 그려진다. 여기서는 봉투 하나로 다시 그리게 한다
    await act(() => store.getState().addEntry({ mood: 4 }));
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    expect(last().dangol).toEqual({ regular: true, source: "account", until: "2026-12-20T09:30:00.000Z" });
  });

  it("저장소를 다시 읽어도 자료가 같으면 다시 넘기지 않는다", async () => {
    const { store } = await renderSync();
    const calls = save.mock.calls.length;
    await act(() => store.getState().reload());
    expect(save).toHaveBeenCalledTimes(calls);
  });

  it("넘기지 못하면 알리고, 같은 자료여도 다음에 다시 넘긴다", async () => {
    save.mockRejectedValueOnce(new Error("App Group 없음"));
    const { store } = await renderSync();
    await vi.waitFor(() => expect(reported).toHaveBeenCalled());
    const failed = save.mock.calls.at(-1)![0];
    await act(() => store.getState().reload());
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls.at(-1)![0]).toBe(failed);
  });

  it("AC-8 언어를 바꾸면 그 언어로 다시 넘긴다", async () => {
    const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 11, 8, 9)));
    const ui = (locale: "ko" | "en") => (
      <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Seoul">
        <AppStoreProvider store={store}>
          <WidgetSync />
        </AppStoreProvider>
      </NextIntlClientProvider>
    );
    const view = render(ui("ko"));
    await vi.waitFor(() => expect(last().locale).toBe("ko"));
    view.rerender(ui("en"));
    await vi.waitFor(() => expect(last().locale).toBe("en"));
    expect(last().days[0]!.week.title).toBe("This week");
  });

  it("AC-6 소식을 끄면 편지 본문을 소식 대신 안내 한 줄로 다시 넘긴다", async () => {
    const { store } = await renderSync();
    expect(last().days[0]!.letter.off).toBe(false);
    await act(() => store.getState().setNewsEnabled(false));
    await vi.waitFor(() => expect(last().days[0]!.letter.off).toBe(true));
  });
});
