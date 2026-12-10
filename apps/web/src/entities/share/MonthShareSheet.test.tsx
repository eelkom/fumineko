import { createEntry, createSegment, monthlyReport, setNotesEnabled, type DomainDeps, type Entry } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import MonthShareSheet from "./MonthShareSheet";
import { clockAt } from "@/test/clock";

afterEach(cleanup);
let n = 0;
const at = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), uuid: () => `61000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const kept = (d: number): Entry => ({ ...createEntry(at(d), { mood: 4 }), noteKept: true });

function open(entries: Entry[], { notesOn = true, onClose = vi.fn() } = {}) {
  const data = { entries, segments: [createSegment(at(1), { source: "gift" })], timers: [] };
  const store = createAppStore(createMemoryRepository({ ...data, profiles: notesOn ? [] : [setNotesEnabled(undefined, false, at(1))] }), clockAt(new Date(2026, 10, 26, 9)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <MonthShareSheet report={monthlyReport(data, "2026-11-26")} today="2026-11-26" month="11월" title="11월의 후미" summary="편지 3통을 맡겼어요." onClose={onClose} />
    </AppStoreProvider>,
  );
  return onClose;
}

describe("월간 카드 공유 시트", () => {
  it("AC-4 스토리로 열리고 비율 세그먼트로 피드를 고르며, 닫기와 시트 안 빈 곳 누르기를 가른다", async () => {
    const onClose = open([kept(3)]);
    const user = userEvent.setup();
    const sheet = await screen.findByRole("dialog", { name: "11월 카드로 공유" });
    const ratio = within(sheet).getByRole("radiogroup", { name: "카드 비율" });
    expect((within(ratio).getByRole("radio", { name: "스토리 9:16" }) as HTMLInputElement).checked).toBe(true);
    await user.click(within(ratio).getByRole("radio", { name: "피드 4:5" }));
    expect((within(ratio).getByRole("radio", { name: "피드 4:5" }) as HTMLInputElement).checked).toBe(true);
    await user.click(within(sheet).getByRole("heading", { name: "11월 카드로 공유" }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("AC-2 AC-3 쪽지를 넣지 않으니 쪽지 장수 안내와 한 줄 기록 스위치가 없다", async () => {
    open([kept(3), kept(10), kept(24)]);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByRole("switch")).toBeNull();
    expect(within(sheet).queryByText(/간직한 쪽지/)).toBeNull();
  });
});
