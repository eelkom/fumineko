import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { ShareSaveButton } from "./ShareFrame";

const card = { url: "blob:card", blob: new Blob(["png"], { type: "image/png" }) };
const touch = (coarse: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: coarse && query === "(pointer: coarse)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
};
const share = vi.fn();

beforeEach(() => {
  Object.assign(navigator, { canShare: () => true, share });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  share.mockReset();
});

describe("공유 창 이미지 저장", () => {
  it("AC-4 휴대폰처럼 파일 공유가 되는 터치 기기에서는 이미지 저장이 그 파일로 공유 시트를 연다", async () => {
    touch(true);
    share.mockResolvedValue(undefined);
    const onSaved = vi.fn();
    renderWithIntl(<ShareSaveButton card={card} fileName="note-a.png" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "이미지 저장" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("file"));
    const files = share.mock.calls[0]![0].files as File[];
    expect(files.map((f) => [f.name, f.type])).toEqual([["note-a.png", "image/png"]]);
  });

  it("AC-4 데스크톱은 공유 시트 없이 그 이름으로 내려받는 링크다", () => {
    touch(false);
    const onSaved = vi.fn();
    renderWithIntl(<ShareSaveButton card={card} fileName="note-a.png" onSaved={onSaved} />);
    const link = screen.getByRole("link", { name: "이미지 저장" });
    expect([link.getAttribute("href"), link.getAttribute("download")]).toEqual(["blob:card", "note-a.png"]);
    fireEvent.click(link);
    expect(onSaved).toHaveBeenCalledWith("save");
    expect(share).not.toHaveBeenCalled();
  });

  it("AC-4 공유 시트를 닫으면 아무것도 하지 않고, 공유 시트가 열리지 못하면 바로 내려받는다", async () => {
    touch(true);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const onSaved = vi.fn();
    renderWithIntl(<ShareSaveButton card={card} fileName="note-a.png" onSaved={onSaved} />);
    share.mockRejectedValueOnce(new DOMException("closed", "AbortError"));
    fireEvent.click(screen.getByRole("button", { name: "이미지 저장" }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(click).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();

    share.mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError"));
    fireEvent.click(screen.getByRole("button", { name: "이미지 저장" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("save"));
    expect(click).toHaveBeenCalledOnce();
  });
});
