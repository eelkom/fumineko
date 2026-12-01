import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { BottomNav } from "./BottomNav";

const pathname = vi.hoisted(() => ({ current: "/ko/app" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

afterEach(() => {
  cleanup();
  pathname.current = "/ko/app";
});

describe("AC-1 웹 앱 하단 내비", () => {
  it("AC-1 오늘, 돌아보기, 마이페이지가 이 순서로 있고, 지금 화면에 aria-current를 단다", () => {
    renderWithIntl(<BottomNav />);
    const links = within(screen.getByRole("navigation", { name: "주요 화면" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")])).toEqual([
      ["오늘", "/ko/app", "page"],
      ["돌아보기", "/ko/app/report", null],
      ["후미", "/ko/app/me", null],
    ]);
  });

  it("AC-1 마이페이지에서는 마이페이지에 aria-current를 단다", () => {
    pathname.current = "/ko/app/me";
    renderWithIntl(<BottomNav />);
    expect(screen.getByRole("link", { name: "후미" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "오늘" }).getAttribute("aria-current")).toBeNull();
  });

  it("AC-1 돌아보기에서는 돌아보기에 aria-current를 단다", () => {
    pathname.current = "/ko/app/report";
    renderWithIntl(<BottomNav />);
    expect(screen.getByRole("link", { name: "돌아보기" }).getAttribute("aria-current")).toBe("page");
  });

  it("화면 이동으로 연 화면(설정)에서는 내비를 두지 않는다", () => {
    pathname.current = "/ko/app/me/settings";
    renderWithIntl(<BottomNav />);
    expect(screen.queryByRole("navigation", { name: "주요 화면" })).toBeNull();
  });
});
