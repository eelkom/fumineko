import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { BottomNav } from "./BottomNav";
import { TAP_SLOP } from "./TabLink";

const pathname = vi.hoisted(() => ({ current: "/ko/app" }));
const push = vi.hoisted(() => vi.fn());
const tapHaptic = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current, useRouter: () => ({ push }) }));
vi.mock("@/platform/haptics", () => ({ tapHaptic }));

afterEach(() => {
  cleanup();
  push.mockClear();
  tapHaptic.mockReset();
  pathname.current = "/ko/app";
  vi.unstubAllGlobals();
  window.scrollY = 0;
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

  it.each([
    ["/ko/app/", "오늘"],
    ["/ko/app/me/", "후미"],
  ])("앱 묶음처럼 주소 끝에 빗금이 붙어도(%s) 내비가 있고 그 탭에 aria-current를 단다", (path, name) => {
    pathname.current = path;
    renderWithIntl(<BottomNav />);
    expect(screen.getByRole("link", { name }).getAttribute("aria-current")).toBe("page");
  });

  it("화면 이동으로 연 화면(설정)에서는 내비를 두지 않는다", () => {
    pathname.current = "/ko/app/me/settings";
    renderWithIntl(<BottomNav />);
    expect(screen.queryByRole("navigation", { name: "주요 화면" })).toBeNull();
  });
});

describe("스크롤이 멈추기 전에 눌러도 옮기는 탭", () => {
  const at = (x: number, y: number) => [{ clientX: x, clientY: y }];
  // 손가락으로 누르고 떼는 동안을 보낸다. touchend가 막혔는지(브라우저가 click을 만들지 않는지)를 돌려준다
  const tapPrevented = (link: HTMLElement, moves: { x: number; y: number }[] = [], end = { x: 20, y: 20 }) => {
    fireEvent.touchStart(link, { touches: at(20, 20) });
    for (const m of moves) fireEvent.touchMove(link, { touches: at(m.x, m.y) });
    return !fireEvent.touchEnd(link, { touches: [], changedTouches: at(end.x, end.y) });
  };

  it("AC-1 움직이지 않은 터치 탭은 click 없이 그 탭 주소로 옮긴다", () => {
    renderWithIntl(<BottomNav />);
    tapPrevented(screen.getByRole("link", { name: "돌아보기" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/ko/app/report");
  });

  it(`AC-2 누른 자리에서 ${TAP_SLOP}px 안의 떨림은 탭으로 본다`, () => {
    renderWithIntl(<BottomNav />);
    tapPrevented(screen.getByRole("link", { name: "후미" }), [{ x: 26, y: 26 }], { x: 26, y: 26 });
    expect(push).toHaveBeenCalledExactlyOnceWith("/ko/app/me");
  });

  it(`AC-2 ${TAP_SLOP}px 넘게 미끄러지면 되돌아와 떼도 옮기지 않고 click도 막지 않는다`, () => {
    renderWithIntl(<BottomNav />);
    const prevented = tapPrevented(screen.getByRole("link", { name: "돌아보기" }), [{ x: 20, y: 40 }]);
    expect(push).not.toHaveBeenCalled();
    expect(prevented).toBe(false);
  });

  it("AC-2 터치가 취소되거나 손가락이 둘이면 옮기지 않는다", () => {
    renderWithIntl(<BottomNav />);
    const link = screen.getByRole("link", { name: "돌아보기" });
    fireEvent.touchStart(link, { touches: at(20, 20) });
    fireEvent.touchCancel(link);
    fireEvent.touchEnd(link, { changedTouches: at(20, 20) });
    fireEvent.touchStart(link, { touches: [...at(20, 20), ...at(60, 20)] });
    fireEvent.touchEnd(link, { touches: at(60, 20), changedTouches: at(20, 20) });
    expect(push).not.toHaveBeenCalled();
  });

  it("AC-3 터치로 옮기면 touchend를 막아 뒤따르는 click으로 다시 옮기지 않는다", () => {
    renderWithIntl(<BottomNav />);
    expect(tapPrevented(screen.getByRole("link", { name: "돌아보기" }))).toBe(true);
  });

  it("AC-4 터치 없이 온 click(마우스, 키보드)은 터치 처리를 타지 않는다", () => {
    renderWithIntl(<BottomNav />);
    fireEvent.click(screen.getByRole("link", { name: "돌아보기" }));
    expect(push).not.toHaveBeenCalled();
  });

  it("지금 화면의 탭은 터치로 옮기지 않고 링크 기본 동작에 맡긴다", () => {
    renderWithIntl(<BottomNav />);
    expect(tapPrevented(screen.getByRole("link", { name: "오늘" }))).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });
});

describe("앱에서 탭을 옮길 때의 햅틱", () => {
  const at = (x: number, y: number) => [{ clientX: x, clientY: y }];
  const tap = (link: HTMLElement, end = { x: 20, y: 20 }, moves: { x: number; y: number }[] = []) => {
    fireEvent.touchStart(link, { touches: at(20, 20) });
    for (const m of moves) fireEvent.touchMove(link, { touches: at(m.x, m.y) });
    fireEvent.touchEnd(link, { touches: [], changedTouches: at(end.x, end.y) });
  };

  it("AC-1 다른 탭을 손가락으로 탭하면 햅틱을 한 번 울리고 그 화면으로 옮긴다", () => {
    renderWithIntl(<BottomNav />);
    tap(screen.getByRole("link", { name: "돌아보기" }));
    expect(tapHaptic).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledExactlyOnceWith("/ko/app/report");
  });

  it("AC-2 지금 탭을 다시 누르거나 미끄러진 터치, 취소된 터치에서는 울리지 않는다", () => {
    renderWithIntl(<BottomNav />);
    tap(screen.getByRole("link", { name: "오늘" }));
    const report = screen.getByRole("link", { name: "돌아보기" });
    tap(report, { x: 20, y: 20 }, [{ x: 20, y: 40 }]);
    fireEvent.touchStart(report, { touches: at(20, 20) });
    fireEvent.touchCancel(report);
    fireEvent.touchEnd(report, { changedTouches: at(20, 20) });
    expect(tapHaptic).not.toHaveBeenCalled();
  });

  it("마우스나 키보드 click은 울리지 않는다", () => {
    renderWithIntl(<BottomNav />);
    fireEvent.click(screen.getByRole("link", { name: "돌아보기" }));
    expect(tapHaptic).not.toHaveBeenCalled();
  });
});

describe("내비 자리", () => {
  const css = readFileSync("src/features/nav/BottomNav.module.css", "utf8");
  const shared = (name: string) => readFileSync(`src/shared/ui/${name}.module.css`, "utf8");

  it("화면 아래 고정이고 어떤 화면 모드에서도 아래로 비키지 않는다", () => {
    expect(css).toMatch(/\.nav \{[^}]*position: fixed;/);
    expect(css).not.toMatch(/translateY/);
  });

  it("AC-1 시트와 확인 창은 안에서 끝에 닿아도 뒤 화면을 끌고 가지 않는다", () => {
    for (const [name, cls] of [["Sheet", "sheet"], ["Dialog", "dialog"]] as const) {
      const rule = shared(name).match(new RegExp(`\\.${cls} \\{[^}]*\\}`))![0];
      expect(rule, name).toContain("overscroll-behavior: contain;");
    }
  });
});
