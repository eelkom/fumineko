import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { LanguageMenu } from "./LanguageMenu";

// 웹 앱 화면에 있는 것처럼 그린다. 실제 이동은 E2E가 본다
vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app" }));

afterEach(cleanup);

describe("AC-3 언어 메뉴", () => {
  it("AC-3 언어 이름을 그 언어로 보이고, 고른 언어를 기억하게 하는 표시를 붙여 같은 화면의 그 언어 주소를 가리킨다", () => {
    renderWithIntl(<LanguageMenu />);
    const links = within(screen.getByRole("navigation", { name: "언어" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("lang")])).toEqual([
      ["한국어", "/ko/app?remember", "ko"],
      ["English", "/en/app?remember", "en"],
      ["日本語", "/ja/app?remember", "ja"],
    ]);
  });

  it("AC-3 지금 언어에 aria-current를 단다", () => {
    renderWithIntl(<LanguageMenu />);
    expect(screen.getByRole("link", { name: "한국어" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "English" }).getAttribute("aria-current")).toBeNull();
  });
});
