import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

afterEach(cleanup);

describe("AC-6 마이페이지 설정", () => {
  it("AC-6 설정에 언어 메뉴와 기록이 저장되는 곳 안내가 있다", () => {
    renderWithIntl(<MyPage />);
    const settings = screen.getByRole("region", { name: "설정" });
    expect(within(settings).getByRole("navigation", { name: "언어" })).toBeTruthy();
    expect(within(settings).getByRole("link", { name: "English" }).getAttribute("href")).toBe("/en/app/me?remember");
    expect(within(settings).getByText(/이 브라우저에만/)).toBeTruthy();
  });
});
