import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import NoteLetterSheet from "@/features/today/NoteLetterSheet";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { clockAt } from "@/test/clock";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/platform/analytics", () => ({ analytics: { track } }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  track.mockClear();
});

const shareEvents = () => track.mock.calls.filter(([name]) => String(name).startsWith("share_"));

async function openPostcard() {
  const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 10, 28, 21)));
  renderWithIntl(
    <AppStoreProvider store={store} sync={null}>
      <NoteLetterSheet
        noteId="c01"
        mood={4}
        localDate="2026-11-28"
        day="11.28"
        name="후미"
        askName={false}
        kept={false}
        keeping={false}
        keepFailed={false}
        onKeep={() => {}}
        initialView="letter"
        top={240}
        onClose={() => {}}
      />
    </AppStoreProvider>,
  );
  const sheet = await screen.findByRole("dialog", { name: "후미의 답장" });
  const user = userEvent.setup();
  expect(shareEvents()).toEqual([]);
  await user.click(within(sheet).getByRole("button", { name: "친구에게 건네기" }));
  await within(sheet).findByRole("heading", { name: "친구에게 건네기" });
  return { sheet, user };
}

describe("AC-5 공유 이벤트", () => {
  it("AC-5 엽서 화면을 열면 share_opened가 한 번 남고, 링크를 복사하면 share_completed copy가 남는다", async () => {
    const { sheet, user } = await openPostcard();
    await waitFor(() => expect(shareEvents()).toEqual([["share_opened", {}]]));
    await user.click(within(sheet).getByRole("button", { name: /링크 복사/ }));
    await waitFor(() => expect(shareEvents()).toEqual([["share_opened", {}], ["share_completed", { how: "copy" }]]));
  });

  it("AC-5 복사하지 못하면 share_completed를 남기지 않는다", async () => {
    const { sheet, user } = await openPostcard();
    // userEvent.setup()가 클립보드를 자기 것으로 바꾸므로 연 뒤에 막는다
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    await user.click(within(sheet).getByRole("button", { name: /링크 복사/ }));
    await within(sheet).findByText(/링크를 복사하지 못했어요/);
    expect(shareEvents()).toEqual([["share_opened", {}]]);
  });
});

describe("기분은 늘 들어간다", () => {
  it("엽서 화면에는 기분 스위치가 없다", async () => {
    const { sheet } = await openPostcard();
    expect(within(sheet).queryAllByRole("switch").map((s) => s.getAttribute("aria-label") ?? s.textContent)).not.toContainEqual(expect.stringContaining("기분"));
    expect(within(sheet).getByText("한 줄은 켤 때만 카드에 들어가요. 링크에는 쪽지만 담겨요.")).toBeTruthy();
  });
});
