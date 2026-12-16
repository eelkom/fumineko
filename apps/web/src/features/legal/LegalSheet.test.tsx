import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LegalSheet } from "./LegalSheet";

const openWindow = vi.fn();
beforeEach(() => vi.stubGlobal("open", openWindow));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  openWindow.mockReset();
});

/** 동의 창처럼 체크 칸 옆에 새 창 링크가 있는 화면 */
function Screen() {
  return (
    <>
      <input type="checkbox" aria-label="만 14세 이상" />
      <a href="/ko/terms" target="_blank">이용약관</a>
      <a href="https://apps.apple.com/app/id1" target="_blank">앱 받기</a>
      <LegalSheet />
    </>
  );
}

/** 연 문서 자리에 그 문서의 링크를 넣고 읽기가 끝났다고 알린다 */
function loadPage(html: string, path = "/ko/terms/") {
  const frame = screen.getByTitle<HTMLIFrameElement>("이용약관");
  // jsdom은 iframe 주소를 읽지 않아 문서를 직접 만들어 준다
  const doc = document.implementation.createHTMLDocument();
  doc.head.innerHTML = `<base href="${new URL(path, location.href).href}">`;
  doc.body.innerHTML = html;
  Object.defineProperty(frame, "contentDocument", { value: doc });
  fireEvent.load(frame);
  /** 누르고, 문서가 그대로 다루면(막지 않았으면) true */
  return (name: string) =>
    [...doc.querySelectorAll("a")].find((a) => a.textContent === name)!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

it("앱 약관 링크 AC-2 AC-3 앱 안 주소의 새 창 링크는 문서를 덮어 열고, 뒤로를 누르면 닫히며 체크한 것이 남는다", () => {
  render(<Screen />);
  const check = screen.getByRole("checkbox");
  fireEvent.click(check);
  expect(fireEvent.click(screen.getByRole("link", { name: "이용약관" }))).toBe(false);
  expect(screen.getByTitle("이용약관").getAttribute("src")).toContain("/ko/terms");

  const press = loadPage('<a href="/ko/app/me/settings">뒤로</a><a href="#s2">제2조</a><a href="mailto:contact@fumineko.com">메일</a><a href="https://example.com/">바깥</a>');
  // 목차는 문서가 그대로 다룬다
  expect(press("제2조")).toBe(true);
  // 메일과 바깥 주소는 새 창으로 넘겨 iOS가 연다
  expect(press("메일")).toBe(false);
  expect(press("바깥")).toBe(false);
  expect(openWindow.mock.calls).toEqual([["mailto:contact@fumineko.com"], ["https://example.com/"]]);
  expect(screen.getByTitle("이용약관")).toBeTruthy();

  act(() => void press("뒤로"));
  expect(screen.queryByTitle("이용약관")).toBeNull();
  expect((check as HTMLInputElement).checked).toBe(true);
});

it("앱 약관 링크 AC-3 바깥 주소의 새 창 링크는 건드리지 않는다", () => {
  render(<Screen />);
  const link = screen.getByRole("link", { name: "앱 받기" });
  // jsdom이 이동을 흉내 내지 않게 막되, LegalSheet가 막았는지는 문서를 열었는지로 본다
  link.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(link);
  expect(document.querySelector("iframe")).toBeNull();
});

it("앱 약관 링크 AC-1 링크를 받기 전에 뒤로를 눌러 앱 화면이 문서 자리에 열리면 바로 닫는다", () => {
  render(<Screen />);
  fireEvent.click(screen.getByRole("link", { name: "이용약관" }));
  act(() => void loadPage("", "/ko/app/me/settings/"));
  expect(document.querySelector("iframe")).toBeNull();
});

it("AC-3 연 문서의 머리가 상태 막대를 비우도록 바깥 화면이 쓰는 안전 영역을 옮긴다", () => {
  document.documentElement.style.setProperty("--safe-area-top", "max(59px, 0px)");
  render(<Screen />);
  fireEvent.click(screen.getByRole("link", { name: "이용약관" }));
  loadPage("");
  expect(screen.getByTitle<HTMLIFrameElement>("이용약관").contentDocument!.documentElement.style.getPropertyValue("--native-safe-area-top")).toBe("max(59px, 0px)");
  document.documentElement.style.removeProperty("--safe-area-top");
});
