import { createEntry, setNotesEnabled, type DomainDeps, type Entry } from "@fumineko/domain";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import DaySheet from "./DaySheet";

const panel = vi.hoisted(() => vi.fn());
// 엽서 칸은 캔버스로 카드를 그리므로 넘겨받은 값만 확인한다. 엽서 칸 자체는 SharePanel 테스트가 본다
vi.mock("next/dynamic", () => ({
  default: () => (props: { localDate: string }) => {
    panel(props);
    return <p>엽서 칸 {props.localDate}</p>;
  },
}));

afterEach(() => {
  cleanup();
  panel.mockClear();
});

let n = 0;
const at = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), uuid: () => `62000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const entryOn = (d: number, extra: Partial<Entry> = {}): Entry => ({ ...createEntry(at(d), { mood: 4, note: "바람이 차가워졌다" }), ...extra });

function open(date: string, entries: Entry[], { notesOn = true, onClose = vi.fn() } = {}) {
  const profiles = notesOn ? [] : [setNotesEnabled(undefined, false, at(1))];
  const store = createAppStore(createMemoryRepository({ entries, segments: [], timers: [], profiles }), clockAt(new Date(2026, 10, 26, 9)));
  renderWithIntl(
    <AppStoreProvider store={store} sync={null}>
      <DaySheet initialDate={date as Entry["localDate"]} onClose={onClose} />
    </AppStoreProvider>,
  );
  return onClose;
}

describe("그날 시트의 지난 답장 건네기", () => {
  it("AC-1 지난 날 답장이 보이면 그 아래 친구에게 건네기가 있다", async () => {
    open("2026-11-23", [entryOn(23, { noteKept: true })]);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("NOTE 11.23")).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "친구에게 건네기" })).toBeTruthy();
  });

  it("AC-1 간직하지 않은 답장에도 건네기가 있다", async () => {
    open("2026-11-23", [entryOn(23)]);
    expect(await screen.findByRole("button", { name: "친구에게 건네기" })).toBeTruthy();
  });

  it("AC-2 누르면 같은 시트가 친구에게 건네기 공유 화면으로 바뀌고 소인은 그날이다", async () => {
    open("2026-11-23", [entryOn(23)]);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "친구에게 건네기" }));
    const sheet = await screen.findByRole("dialog", { name: "친구에게 건네기" });
    expect(within(sheet).getByText("엽서 칸 2026-11-23")).toBeTruthy();
    expect(panel).toHaveBeenLastCalledWith(expect.objectContaining({ localDate: "2026-11-23", mood: 4, line: "바람이 차가워졌다" }));
    // 공유 화면에는 전날과 다음 날이 없다
    expect(within(sheet).queryByRole("button", { name: /전날/ })).toBeNull();
    expect(document.activeElement).toBe(within(sheet).getByRole("heading", { name: "친구에게 건네기" }));
  });

  it("AC-3 예시 날에는 건네기가 없다", async () => {
    open("2026-11-23", [entryOn(23, { isSample: true })]);
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "친구에게 건네기" })).toBeNull();
  });

  it("AC-3 쉬어 간 날에는 건네기가 없다", async () => {
    open("2026-11-24", [entryOn(23)]);
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "친구에게 건네기" })).toBeNull();
  });

  it("AC-3 쪽지를 껐으면 건네기가 없다", async () => {
    open("2026-11-23", [entryOn(23)], { notesOn: false });
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "친구에게 건네기" })).toBeNull();
  });

  it("AC-3 오늘에는 건네기가 없다", async () => {
    open("2026-11-26", [entryOn(26)]);
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "친구에게 건네기" })).toBeNull();
  });

  it.each(["닫기", "Esc"])("AC-4 공유 화면의 %s는 시트를 닫는다", async (how) => {
    const onClose = open("2026-11-23", [entryOn(23)]);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "친구에게 건네기" }));
    const sheet = await screen.findByRole("dialog", { name: "친구에게 건네기" });
    // jsdom은 Esc에 dialog의 cancel을 내지 않으므로 cancel을 직접 보낸다. 실제 Esc는 e2e가 본다
    if (how === "Esc") fireEvent(sheet, new Event("cancel", { cancelable: true }));
    else await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
