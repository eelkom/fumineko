import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import HomeScreenSheet from "./HomeScreenSheet";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const open = (initial: "ios" | "android" | "inApp", onClose = vi.fn()) => {
  renderWithIntl(<HomeScreenSheet initial={initial} name="후미" onClose={onClose} />);
  return { sheet: screen.getByRole("dialog", { name: "홈 화면에 후미 두기" }), onClose };
};

describe("AC-4 AC-5 홈 화면에 두는 방법 시트", () => {
  it("AC-4 받은 탭으로 열리고, 탭은 화살표 키로 옮기며 고른 탭만 Tab 키로 닿는다", async () => {
    const user = userEvent.setup();
    const { sheet } = open("ios");
    const ios = within(sheet).getByRole("tab", { name: "iPhone" });
    expect(ios.getAttribute("aria-selected")).toBe("true");
    expect(within(sheet).getByRole("tab", { name: "Android" }).tabIndex).toBe(-1);
    ios.focus();
    await user.keyboard("{ArrowRight}");
    const android = within(sheet).getByRole("tab", { name: "Android" });
    expect(android.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(android);
    expect(within(sheet).getByRole("tabpanel").textContent).toContain("Chrome 오른쪽 위 메뉴");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(within(sheet).getByRole("tab", { name: "앱 안에서 열었어요" }).getAttribute("aria-selected")).toBe("true");
  });

  it("AC-4 시트 안 빈 곳을 눌러도 닫히지 않고, 닫기를 누르면 닫힌다", async () => {
    const user = userEvent.setup();
    const { sheet, onClose } = open("ios");
    await user.click(within(sheet).getByRole("tabpanel"));
    await user.click(within(sheet).getByRole("heading"));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("AC-5 앱 안 탭은 주소를 복사하고, 웹뷰가 클립보드를 막으면 주소를 직접 보여 준다", async () => {
    const user = userEvent.setup();
    const { sheet } = open("inApp");
    await user.click(within(sheet).getByRole("button", { name: "주소 복사하기" }));
    expect(await within(sheet).findByText("주소를 복사했어요")).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(location.href);

    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    await user.click(within(sheet).getByRole("button", { name: "주소 복사하기" }));
    expect(await within(sheet).findByText(/복사하지 못했어요/)).toBeTruthy();
    expect(within(sheet).getByText(location.href)).toBeTruthy();
  });
});
