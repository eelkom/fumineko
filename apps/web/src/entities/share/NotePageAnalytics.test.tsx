import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { NotePageStartLink, NotePageView } from "./NotePageAnalytics";

const analytics = vi.hoisted(() => ({ track: vi.fn(), rememberFirstTouch: vi.fn() }));
vi.mock("@/platform/analytics", () => ({ analytics }));

afterEach(() => {
  cleanup();
  analytics.track.mockClear();
  analytics.rememberFirstTouch.mockClear();
});

describe("공유 쪽지 페이지 분석", () => {
  it("AC-1 AC-3 열면 처음 채널을 쪽지 페이지로 먼저 남기고, 속성 없는 보기 이벤트를 한 번 남긴다(다시 그려도 한 번)", () => {
    const { rerender } = render(<NotePageView />);
    rerender(<NotePageView />);
    expect(analytics.rememberFirstTouch).toHaveBeenCalledExactlyOnceWith({ channel: "direct", creative: "none" }, "note");
    expect(analytics.track.mock.calls).toEqual([["note_page_viewed", {}]]);
    expect(analytics.rememberFirstTouch.mock.invocationCallOrder[0]).toBeLessThan(analytics.track.mock.invocationCallOrder[0] ?? 0);
  });

  it("AC-1 페이지를 다시 불러오면 다시 센다", () => {
    render(<NotePageView />).unmount();
    render(<NotePageView />);
    expect(analytics.track.mock.calls).toEqual([
      ["note_page_viewed", {}],
      ["note_page_viewed", {}],
    ]);
  });

  it("AC-2 앱으로 들어가는 버튼을 누르면 남긴다", async () => {
    renderWithIntl(<NotePageStartLink>나도 오늘 기록하기</NotePageStartLink>);
    const link = screen.getByRole("link", { name: "나도 오늘 기록하기" });
    expect(link.getAttribute("href")).toMatch(/\/app$/);
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    expect(analytics.track.mock.calls).toEqual([["note_page_started", {}]]);
  });
});
