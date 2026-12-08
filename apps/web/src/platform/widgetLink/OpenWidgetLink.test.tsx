import { messages } from "@fumineko/i18n";
import { act, cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenWidgetLink } from "./OpenWidgetLink";

const opened = vi.hoisted(() => ({ listener: null as ((url: string) => void) | null }));
vi.mock("./appUrlOpen", () => ({
  onAppUrlOpen: (listener: (url: string) => void) => {
    opened.listener = listener;
    return () => (opened.listener = null);
  },
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  cleanup();
  push.mockClear();
});

const renderIn = (locale: "ko" | "ja" = "ko") =>
  render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      <OpenWidgetLink />
    </NextIntlClientProvider>,
  );

const open = (url: string) => act(() => opened.listener?.(url));

describe("위젯을 눌러 연 앱", () => {
  it("AC-10 감정 달력 위젯 주소면 지금 언어의 돌아보기로 옮긴다", () => {
    renderIn("ja");
    open("fumineko://report");
    expect(push).toHaveBeenCalledWith("/ja/app/report");
  });

  it("AC-10 후미와 편지 위젯 주소면 오늘 화면으로 옮긴다", () => {
    renderIn();
    open("fumineko://today");
    expect(push).toHaveBeenCalledWith("/ko/app");
  });

  it("AC-10 모르는 주소는 옮기지 않는다", () => {
    renderIn();
    open("fumineko://unknown");
    open("com.googleusercontent.apps.x://oauth");
    expect(push).not.toHaveBeenCalled();
  });

  it("화면이 사라지면 그만 듣는다", () => {
    const { unmount } = renderIn();
    unmount();
    expect(opened.listener).toBeNull();
  });
});
