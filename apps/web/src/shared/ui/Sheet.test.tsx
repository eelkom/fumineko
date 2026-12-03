import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DRAG_CLOSE, Sheet } from "./Sheet";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** 버튼으로 여닫는 시트. 닫히면 사라진다 */
function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        열기
      </button>
      {open && (
        <Sheet title="시트 제목" closeLabel="닫기" onClose={() => setOpen(false)} footer={<button type="button">저장</button>}>
          <p>내용</p>
        </Sheet>
      )}
    </>
  );
}

const open = async () => {
  await userEvent.click(screen.getByRole("button", { name: "열기" }));
  return screen.getByRole("dialog", { name: "시트 제목" });
};
const handleOf = (sheet: HTMLElement) => sheet.querySelector<HTMLElement>("[data-part=drag]")!;
/** 제목 줄을 dy만큼 끌어내린다. end가 있으면 그 방식으로 놓는다 */
const pull = (sheet: HTMLElement, dy: number, end?: "up" | "cancel") => {
  const handle = handleOf(sheet);
  fireEvent.pointerDown(handle, { clientY: 400, button: 0, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientY: 400 + dy, pointerId: 1 });
  if (end === "up") fireEvent.pointerUp(handle, { clientY: 400 + dy, pointerId: 1 });
  if (end === "cancel") fireEvent.pointerCancel(handle, { clientY: 400 + dy, pointerId: 1 });
};

describe("시트 공통 틀", () => {
  it("AC-1 손잡이, 제목, X, 아래 고정 버튼이 있다", async () => {
    render(<Harness />);
    const sheet = await open();
    expect(handleOf(sheet).querySelector("[data-part=grip]")).not.toBeNull();
    expect(within(sheet).getByRole("heading", { name: "시트 제목" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "닫기" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "저장" }).parentElement?.className).toContain("footer");
  });

  it(`AC-1 제목 줄을 ${DRAG_CLOSE}px 넘게 끌어내리면 닫히고 연 버튼으로 초점이 돌아온다`, async () => {
    render(<Harness />);
    pull(await open(), DRAG_CLOSE + 1, "up");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
  });

  it("AC-1 끄는 동안 시트가 따라 내려오고, 덜 끌어 놓으면 닫히지 않고 제자리로 돌아온다", async () => {
    render(<Harness />);
    const sheet = await open();
    pull(sheet, 40);
    expect(sheet.style.translate).toMatch(/ 40px$/);
    fireEvent.pointerUp(handleOf(sheet), { clientY: 440, pointerId: 1 });
    expect(screen.getByRole("dialog", { name: "시트 제목" }).style.translate).toBe("");
  });

  it("AC-1 끌기가 취소되면 멀리 끌었어도 닫히지 않는다", async () => {
    render(<Harness />);
    pull(await open(), DRAG_CLOSE * 2, "cancel");
    expect(screen.getByRole("dialog", { name: "시트 제목" }).style.translate).toBe("");
  });

  it("AC-1 다른 손가락이 제목 줄을 눌러도 처음 끌던 손가락으로만 판정한다", async () => {
    render(<Harness />);
    const sheet = await open();
    const handle = handleOf(sheet);
    fireEvent.pointerDown(handle, { clientY: 400, button: 0, pointerId: 1 });
    fireEvent.pointerDown(handle, { clientY: 100, button: 0, pointerId: 2 });
    fireEvent.pointerUp(handle, { clientY: 400 + DRAG_CLOSE * 2, pointerId: 2 });
    expect(screen.getByRole("dialog", { name: "시트 제목" })).toBeTruthy();
    fireEvent.pointerUp(handle, { clientY: 420, pointerId: 1 });
    expect(screen.getByRole("dialog", { name: "시트 제목" }).style.translate).toBe("");
  });

  it("AC-1 X나 바깥 막을 누르면 닫힌다", async () => {
    render(<Harness />);
    await userEvent.click(within(await open()).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(await open());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("끄는 동안에는 따라가기 표시를 달고, 놓으면 뗀다(놓은 뒤 모션으로 돌아간다)", async () => {
    render(<Harness />);
    const sheet = await open();
    pull(sheet, 40);
    expect(sheet.hasAttribute("data-dragging")).toBe(true);
    fireEvent.pointerUp(handleOf(sheet), { clientY: 440, pointerId: 1 });
    expect(sheet.hasAttribute("data-dragging")).toBe(false);
  });

  it("닫을 때는 모달인 채로 내려가는 모션을 마친 뒤 닫고 치운다", async () => {
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const closing = { finished, effect: { getComputedTiming: () => ({ endTime: 200 }) } } as unknown as Animation;
    const endless = { finished: new Promise<void>(() => {}), effect: { getComputedTiming: () => ({ endTime: Infinity }) } } as unknown as Animation;
    render(<Harness />);
    const sheet = await open();
    sheet.getAnimations = () => [closing, endless];
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(sheet.hasAttribute("data-closing")).toBe(true);
    expect((sheet as HTMLDialogElement).open).toBe(true);
    // 닫는 중에 다시 눌러도 한 번만 닫는다
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    finish();
    await vi.waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());
  });
});
