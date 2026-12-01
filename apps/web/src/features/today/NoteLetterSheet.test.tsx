import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import NoteLetterSheet, { type NoteLetterSheetProps } from "./NoteLetterSheet";
import { clockAt } from "@/test/clock";

afterEach(cleanup);

const base: NoteLetterSheetProps = {
  noteId: "c01",
  mood: 4,
  localDate: "2026-11-28",
  day: "11.28",
  name: "후미",
  askName: false,
  kept: false,
  keeping: false,
  keepFailed: false,
  onKeep: () => {},
  initialView: "letter",
  top: 240,
  onClose: () => {},
};
async function renderSheet(props: Partial<NoteLetterSheetProps> = {}) {
  const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 10, 28, 21)));
  renderWithIntl(
    <AppStoreProvider store={store} sync={null}>
      <NoteLetterSheet {...base} {...props} />
    </AppStoreProvider>,
  );
  return screen.findByRole("dialog");
}

describe("편지 시트", () => {
  it("AC-1 무대 아래 끝에서 멈추도록 받은 높이에 선다", async () => {
    expect((await renderSheet({ top: 312 })).style.top).toBe("312px");
  });

  it("AC-3 우표와 소인, 답장 첫 문장, 답장, 서명, 간직하기와 친구에게 건네기 순서로 놓인다", async () => {
    const sheet = await renderSheet({ line: "붕어빵" });
    const stamp = sheet.querySelector("[data-part=stamp]")!;
    const text = within(sheet).getByText("오늘도 수고했어.", { exact: false, selector: "p" });
    const sign = within(sheet).getByText("후미", { selector: "p" });
    const keep = within(sheet).getByRole("button", { name: "간직하기" });
    const give = within(sheet).getByRole("button", { name: "친구에게 건네기" });
    const order = [stamp, text, sign, keep, give];
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(text.firstElementChild?.textContent).toBe("봉투가 도톰하네. 잘 접어 둘게.");
    expect(sheet.textContent).not.toContain("붕어빵");
    expect(within(sheet).queryByText("간직함")).toBeNull();
  });

  it("AC-3 우표만 보낸 날 답장 첫 문장은 우표만 와도 반갑다는 말이다", async () => {
    const sheet = await renderSheet();
    const text = within(sheet).getByText("오늘도 수고했어.", { exact: false, selector: "p" });
    expect(text.firstElementChild?.textContent).toBe("우표만 와도 반가워.");
  });

  it("AC-3 아래 고정 버튼 줄의 주 버튼은 간직하기이고 건네기는 테두리 버튼이다", async () => {
    const sheet = await renderSheet();
    const keep = within(sheet).getByRole("button", { name: "간직하기" });
    expect(keep.className).toBe("primary");
    expect(within(sheet).getByRole("button", { name: "친구에게 건네기" }).className).toBe("action");
    expect(keep.closest(".footer")).not.toBeNull();
  });

  it("AC-4 간직한 답장에는 간직함 도장이 찍히고 간직 버튼이 테두리 버튼 간직했어요가 된다", async () => {
    const kept = await renderSheet({ kept: true });
    expect(within(kept).getByText("간직함")).toBeTruthy();
    expect(within(kept).getByRole("button", { name: "간직했어요" }).className).toBe("kept");
    expect(within(kept).getByText("간직한 답장은 후미 탭의 받은 답장에서 언제든 다시 읽을 수 있어요.")).toBeTruthy();
  });

  it("AC-5 친구에게 건네기를 누르면 같은 시트가 제목이 친구에게 건네기인 공유 창이 되고, X는 시트를 닫는다", async () => {
    const onClose = vi.fn();
    const sheet = await renderSheet({ onClose });
    const user = userEvent.setup();
    await user.click(within(sheet).getByRole("button", { name: "친구에게 건네기" }));
    expect(screen.getAllByRole("dialog")).toEqual([sheet]);
    expect(within(sheet).getByRole("heading", { name: "친구에게 건네기" })).toBe(document.activeElement);
    expect(within(sheet).queryByRole("button", { name: "간직하기" })).toBeNull();
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("AC-5 오늘 화면의 건네기로 열면 처음부터 공유 창이다", async () => {
    const sheet = await renderSheet({ initialView: "postcard" });
    expect(within(sheet).getByRole("heading", { name: "친구에게 건네기" })).toBeTruthy();
    expect(sheet.style.top).toBe("");
  });

  it("AC-6 이름을 아직 안 지었으면 서명이 버튼이고 누르면 이름 칸이 열린다", async () => {
    const sheet = await renderSheet({ askName: true });
    expect(within(sheet).queryByRole("textbox", { name: "새 이름" })).toBeNull();
    const sign = within(sheet).getByRole("button", { name: "후미 이름 지어 주기" });
    expect(sign.getAttribute("aria-expanded")).toBe("false");
    await userEvent.setup().click(sign);
    expect(sign.getAttribute("aria-expanded")).toBe("true");
    expect(within(sheet).getByRole("textbox", { name: "새 이름" })).toBeTruthy();
  });

  it("AC-8 열면 초점이 답장 본문에 간다", async () => {
    const sheet = await renderSheet();
    expect(document.activeElement).toBe(within(sheet).getByText("오늘도 수고했어.", { exact: false, selector: "p" }));
  });
});
