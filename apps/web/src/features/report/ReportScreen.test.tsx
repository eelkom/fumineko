import { createEntry, type DomainDeps } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { ReportScreen } from "./ReportScreen";

const search = vi.hoisted(() => ({ current: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.current) }));

afterEach(() => {
  cleanup();
  search.current = "";
});

const TODAY = new Date(2026, 10, 26, 9);
const deps: DomainDeps = { now: () => TODAY, random: () => 0.9, uuid: () => "70000000-0000-4000-8000-000000000001" };

function renderReport() {
  const repo = createMemoryRepository({ entries: [createEntry(deps, { mood: 4 })] });
  const store = createAppStore(repo, clockAt(TODAY));
  const ui = () => (
    <AppStoreProvider store={store}>
      <ReportScreen />
    </AppStoreProvider>
  );
  const view = renderWithIntl(ui());
  // 다시 그릴 때도 같은 번역 제공자로 감싼다
  const withIntl = () => (
    <NextIntlClientProvider locale="ko" messages={messages.ko} timeZone="Asia/Seoul">
      {ui()}
    </NextIntlClientProvider>
  );
  return { rerender: () => view.rerender(withIntl()) };
}

describe("주간과 월간 탭", () => {
  it("보기 쿼리가 month면 월간으로 연다", async () => {
    search.current = "view=month";
    renderReport();
    expect((await screen.findByRole("tab", { name: "MONTHLY" })).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("article", { name: "이번 달 돌아보기" })).toBeTruthy();
  });

  it("보기 쿼리가 없으면 주간이고, 화살표로 옮기면 바로 바뀌며 주소만 고친다", async () => {
    const replace = vi.spyOn(window.history, "replaceState");
    renderReport();
    const weekly = await screen.findByRole("tab", { name: "WEEKLY" });
    expect(weekly.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("이번 주 돌아보기");
    fireEvent.keyDown(weekly, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "MONTHLY" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "MONTHLY" }));
    expect(await screen.findByRole("article", { name: "이번 달 돌아보기" })).toBeTruthy();
    expect(String(replace.mock.calls.at(-1)?.[2])).toMatch(/\?view=month$/);
    fireEvent.keyDown(screen.getByRole("tab", { name: "MONTHLY" }), { key: "Home" });
    expect(String(replace.mock.calls.at(-1)?.[2])).not.toContain("view=");
    replace.mockRestore();
  });

  it("밖에서 주소의 보기가 바뀌면(내비의 리포트 링크 등) 화면도 따라간다", async () => {
    search.current = "view=month";
    const { rerender } = renderReport();
    expect(await screen.findByRole("article", { name: "이번 달 돌아보기" })).toBeTruthy();
    search.current = "";
    rerender();
    expect(await screen.findByRole("article", { name: "이번 주 돌아보기" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "WEEKLY" }).getAttribute("aria-selected")).toBe("true");
  });
});
