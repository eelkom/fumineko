import { messages } from "@fumineko/i18n";
import { act, cleanup, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { BottomNav } from "./BottomNav";

const pathname = vi.hoisted(() => ({ current: "/ko/app" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

afterEach(() => {
  cleanup();
  pathname.current = "/ko/app";
  vi.unstubAllGlobals();
  vi.useRealTimers();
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

  it("화면 이동으로 연 화면(설정)에서는 내비를 두지 않는다", () => {
    pathname.current = "/ko/app/me/settings";
    renderWithIntl(<BottomNav />);
    expect(screen.queryByRole("navigation", { name: "주요 화면" })).toBeNull();
  });
});

describe("아래로 읽을 때 비키는 내비", () => {
  // 프레임은 직접 돌린다. 한 프레임에 스크롤이 여러 번 와도 계산이 한 번인지 본다
  let frames: FrameRequestCallback[] = [];
  const runFrame = () =>
    act(() => {
      const pending = frames;
      frames = [];
      pending.forEach((f) => f(0));
    });
  const scrollTo = (y: number) => {
    window.scrollY = y;
    window.dispatchEvent(new Event("scroll"));
  };
  // 손가락으로 미는 동안의 스크롤이다
  const touch = () => {
    window.dispatchEvent(new Event("touchstart"));
    window.dispatchEvent(new Event("touchmove"));
  };
  const nav = () => screen.getByRole("navigation", { name: "주요 화면" });

  function setup() {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 3000,
    });
    window.innerHeight = 800;
    return renderWithIntl(<BottomNav />);
  }

  it("AC-2 아래로 내리면 data-reading-down이 붙고 위로 올리면 떨어진다", () => {
    setup();
    touch();
    scrollTo(400);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(true);
    scrollTo(300);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(false);
  });

  it("AC-3 모바일 앱(Capacitor) 안에서는 손가락으로 내려도 숨지 않는다", () => {
    vi.stubGlobal("Capacitor", { isNativePlatform: () => true });
    setup();
    touch();
    scrollTo(900);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(false);
  });

  it("앱이 스스로 옮긴 스크롤(손을 대지 않은 스크롤)에는 숨지 않는다", () => {
    setup();
    scrollTo(900);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(false);
  });

  it("손을 뗀 뒤 이어지는 관성 스크롤도 손가락 스크롤로 본다", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setup();
    touch();
    window.dispatchEvent(new Event("touchend"));
    scrollTo(400);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(true);
    // 관성이 멎은 뒤 앱이 옮긴 스크롤로는 다시 나타나지 않는다
    vi.advanceTimersByTime(200);
    scrollTo(300);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(true);
  });

  it("움직이지 않은 탭 직후 앱이 내린 스크롤에는 숨지 않는다", () => {
    setup();
    window.dispatchEvent(new Event("touchstart"));
    window.dispatchEvent(new Event("touchend"));
    scrollTo(900);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(false);
  });

  it("내비가 없는 화면에서는 스크롤을 듣지 않는다", () => {
    const add = vi.spyOn(window, "addEventListener");
    pathname.current = "/ko/app/me/settings";
    setup();
    expect(add).not.toHaveBeenCalledWith("scroll", expect.any(Function), expect.anything());
    add.mockRestore();
  });

  it("스크롤은 passive로 받고 한 프레임에 여러 번 와도 한 번만 계산한다", () => {
    const add = vi.spyOn(window, "addEventListener");
    setup();
    expect(add).toHaveBeenCalledWith("scroll", expect.any(Function), {
      passive: true,
    });
    scrollTo(200);
    scrollTo(300);
    scrollTo(400);
    expect(frames).toHaveLength(1);
    add.mockRestore();
  });

  it("AC-5 숨어도 링크 셋이 접근성 트리에 남고 aria-hidden이나 inert가 없다", () => {
    setup();
    touch();
    scrollTo(400);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(true);
    expect(within(nav()).getAllByRole("link")).toHaveLength(3);
    expect(nav().getAttribute("aria-hidden")).toBeNull();
    expect(nav().hasAttribute("inert")).toBe(false);
  });

  it("화면을 옮기면 다시 보인다", () => {
    const { rerender } = setup();
    touch();
    scrollTo(400);
    runFrame();
    expect(nav().hasAttribute("data-reading-down")).toBe(true);
    pathname.current = "/ko/app/report";
    rerender(
      <NextIntlClientProvider locale="ko" messages={messages.ko} timeZone="Asia/Seoul">
        <BottomNav />
      </NextIntlClientProvider>,
    );
    expect(nav().hasAttribute("data-reading-down")).toBe(false);
  });
});

describe("내비가 비키는 곳", () => {
  const css = readFileSync("src/features/nav/BottomNav.module.css", "utf8");
  const shared = (name: string) => readFileSync(`src/shared/ui/${name}.module.css`, "utf8");

  it("AC-3 숨기는 규칙은 휴대폰 브라우저 안에만 있어 홈 화면 웹 앱과 데스크톱에서는 늘 보인다", () => {
    const block = css.slice(css.indexOf("@media (display-mode: browser)"));
    expect(block).toMatch(
      /^@media \(display-mode: browser\) and \(pointer: coarse\) \{\s*\.nav\[data-reading-down\]:not\(:focus-within\) \{[^}]*transform: translateY\(100%\);[^}]*pointer-events: none;/,
    );
    expect(css.match(/translateY\(100%\)/g)).toHaveLength(1);
  });

  it("AC-6 움직임 줄이기에서는 미끄러지지 않고 바로 바뀐다", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.nav \{\s*transition: none;/);
  });

  it("AC-1 시트와 확인 창은 안에서 끝에 닿아도 뒤 화면을 끌고 가지 않는다", () => {
    for (const [name, cls] of [["Sheet", "sheet"], ["Dialog", "dialog"]] as const) {
      const rule = shared(name).match(new RegExp(`\\.${cls} \\{[^}]*\\}`))![0];
      expect(rule, name).toContain("overscroll-behavior: contain;");
    }
  });
});
