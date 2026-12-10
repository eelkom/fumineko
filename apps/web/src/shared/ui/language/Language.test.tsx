import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import LanguageSheet from "./LanguageSheet";
import { useLanguageSheet } from "./useLanguageSheet";

// 웹 앱 화면에 있는 것처럼 그린다. 실제 이동은 E2E가 본다
vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app" }));

afterEach(cleanup);

/** 설정 언어 행처럼 useLanguageSheet로 시트를 여는 버튼 */
function Opener() {
  const { open, sheet } = useLanguageSheet();
  return (
    <>
      <button type="button" onClick={open}>
        언어 한국어
      </button>
      {sheet}
    </>
  );
}

describe("언어 시트", () => {
  it("AC-5 언어 이름을 그 언어로 보이고, 고른 언어를 기억하게 하는 표시를 붙여 같은 화면의 그 언어 주소를 가리킨다", () => {
    renderWithIntl(<LanguageSheet onClose={() => {}} />);
    const sheet = screen.getByRole("dialog", { name: "언어" });
    const links = within(sheet).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("lang")])).toEqual([
      ["한국어", "/ko/app?remember", "ko"],
      ["English", "/en/app?remember", "en"],
      ["日本語", "/ja/app?remember", "ja"],
    ]);
    expect(within(sheet).getByRole("link", { name: "한국어" }).getAttribute("aria-current")).toBe("page");
    expect(within(sheet).getByRole("link", { name: "English" }).getAttribute("aria-current")).toBeNull();
  });

  it("AC-5 X를 누르거나 바깥 막을 누르면 시트가 사라지고 연 버튼으로 초점이 돌아온다", async () => {
    renderWithIntl(<Opener />);
    const button = screen.getByRole("button", { name: "언어 한국어" });
    await userEvent.click(button);
    await userEvent.click(within(await screen.findByRole("dialog", { name: "언어" })).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);

    await userEvent.click(button);
    // 대화상자 자신이 받은 누름이 바깥 막이다(안쪽 내용을 누르면 닫히지 않는다)
    await userEvent.click(within(await screen.findByRole("dialog", { name: "언어" })).getByRole("heading", { name: "언어" }));
    expect(screen.getByRole("dialog", { name: "언어" })).toBeTruthy();
    await userEvent.click(screen.getByRole("dialog", { name: "언어" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
