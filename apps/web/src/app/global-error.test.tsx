import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobalError from "./global-error";

vi.mock("@/platform/reportError", () => ({ reportError: vi.fn() }));

// 오류 화면은 <html>부터 그리므로 문서 전체를 그릇으로 쓴다
const renderAt = (path: string) => {
  history.replaceState(null, "", path);
  return render(<GlobalError error={new Error("깨짐")} reset={() => {}} />, { container: document });
};

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

describe("AC-2 레이아웃까지 깨졌을 때의 화면", () => {
  it.each([
    ["/ko/app", "잠깐 문제가 생겼어요", "다시 시도", "ko"],
    ["/en/app", "Something went wrong", "Try again", "en"],
    ["/ja", "問題が発生しました", "もう一度", "ja"],
    ["/fr/app", "Something went wrong", "Try again", "en"],
  ])("AC-2 %s 에서는 주소의 언어로 오류 문구를 보인다", (path, title, retry, lang) => {
    renderAt(path);
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByRole("button", { name: retry })).toBeTruthy();
    expect(document.documentElement.lang).toBe(lang);
  });
});
