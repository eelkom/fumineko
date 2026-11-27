import { createEntry, createSegment, monthlyReport, setNotesEnabled, type DomainDeps, type Entry } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clockAt } from "@/features/today/testUtils";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import MonthShareSheet from "./MonthShareSheet";

afterEach(cleanup);
let n = 0;
const at = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), uuid: () => `61000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const kept = (d: number): Entry => ({ ...createEntry(at(d), { mood: 4 }), noteKept: true });

function open(entries: Entry[], { notesOn = true, onClose = vi.fn() } = {}) {
  const data = { entries, segments: [createSegment(at(1), { source: "gift" })], timers: [] };
  const store = createAppStore(createMemoryRepository({ ...data, profiles: notesOn ? [] : [setNotesEnabled(undefined, false, at(1))] }), clockAt(new Date(2026, 10, 26, 9)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <MonthShareSheet report={monthlyReport(data, "2026-11-26")} entries={entries} month="11월" title="11월의 후미" summary="편지 3통을 맡겼어요." notesOn={notesOn} onClose={onClose} />
    </AppStoreProvider>,
  );
  return onClose;
}

describe("월간 카드 공유 시트", () => {
  it("AC-4 스토리로 열리고 탭으로 피드를 고르며, 닫기와 시트 안 빈 곳 누르기를 가른다", async () => {
    const onClose = open([kept(3)]);
    const user = userEvent.setup();
    const sheet = await screen.findByRole("dialog", { name: "11월 카드 공유" });
    expect(within(sheet).getByRole("tab", { name: "스토리 9:16" }).getAttribute("aria-selected")).toBe("true");
    await user.click(within(sheet).getByRole("tab", { name: "피드 4:5" }));
    expect(within(sheet).getByRole("tab", { name: "피드 4:5" }).getAttribute("aria-selected")).toBe("true");
    // 방향키로 탭을 옮기고 고른 탭만 Tab 키로 닿는다
    expect(within(sheet).getByRole("tab", { name: "스토리 9:16" }).tabIndex).toBe(-1);
    within(sheet).getByRole("tab", { name: "피드 4:5" }).focus();
    await user.keyboard("{ArrowLeft}");
    expect(within(sheet).getByRole("tab", { name: "스토리 9:16" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(within(sheet).getByRole("tab", { name: "스토리 9:16" }));
    await user.click(within(sheet).getByRole("heading"));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("AC-2 간직한 쪽지 장수를 알린다(스토리 두 장, 피드 한 장)", async () => {
    open([kept(3), kept(10), kept(24)]);
    const user = userEvent.setup();
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("간직한 쪽지 2장이 들어가요. 한 줄 기록은 켤 때만 들어가요.")).toBeTruthy();
    await user.click(within(sheet).getByRole("tab", { name: "피드 4:5" }));
    expect(within(sheet).getByText("간직한 쪽지 1장이 들어가요. 한 줄 기록은 켤 때만 들어가요.")).toBeTruthy();
  });

  it("AC-3 한 줄 기록 넣기는 꺼진 채 열리고, 간직한 쪽지가 없거나 쪽지를 껐으면 달력만 들어간다고 알린다", async () => {
    open([createEntry(at(3), { mood: 4 })]);
    const user = userEvent.setup();
    const sheet = await screen.findByRole("dialog");
    const toggle = within(sheet).getByRole("switch", { name: "한 줄 기록 넣기" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(within(sheet).getByText("간직한 쪽지가 없어 달력만 들어가요.")).toBeTruthy();
    await user.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    cleanup();
    open([kept(3)], { notesOn: false });
    expect(within(await screen.findByRole("dialog")).getByText("간직한 쪽지가 없어 달력만 들어가요.")).toBeTruthy();
  });
});
