import { messages } from "@fumineko/i18n";
import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackHead } from "@/shared/ui/BackHead";
import { Dialog } from "@/shared/ui/Dialog";
import { Sheet } from "@/shared/ui/Sheet";
import { AndroidBackButton } from "./AndroidBackButton";

const native = vi.hoisted(() => ({ platform: "android", listener: null as (() => void) | null, minimize: vi.fn(async () => undefined) }));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => native.platform } }));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: (_: string, listener: () => void) => {
      native.listener = listener;
      return Promise.resolve({ remove: () => (native.listener = null) });
    },
    minimizeApp: native.minimize,
  },
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  native.platform = "android";
  // jsdom에는 모달이 없어 열고 닫는 것만 흉내 낸다
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  native.listener = null;
  history.replaceState(null, "", "/");
});

function openAt(path: string, children?: ReactNode) {
  history.replaceState(null, "", path);
  return render(
    <NextIntlClientProvider locale="ja" messages={messages.ja}>
      {children}
      <AndroidBackButton />
    </NextIntlClientProvider>,
  );
}
const pressBack = () => act(() => native.listener?.());

describe("Android의 뒤로 가기", () => {
  it("AC-4 오늘 화면에서는 앱을 끝내지 않고 뒤로 물린다", () => {
    openAt("/ja/app/");
    pressBack();
    expect(native.minimize).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
  });

  it.each(["/ja/app/report/", "/ja/app/me/"])("AC-4 다른 탭(%s)에서는 지금 언어의 오늘 화면으로 간다", (path) => {
    openAt(path);
    pressBack();
    expect(push).toHaveBeenCalledWith("/ja/app");
    expect(native.minimize).not.toHaveBeenCalled();
  });

  it("AC-4 안쪽 화면에서는 머리의 뒤로를 누른다", () => {
    const pressed = vi.fn((e: MouseEvent) => e.preventDefault());
    openAt("/ja/app/me/settings/", <BackHead title="설정" backHref="/ja/app/me" backLabel="뒤로" />);
    screen.getByRole("link", { name: "뒤로" }).addEventListener("click", pressed);
    pressBack();
    expect(pressed).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
  });

  it("AC-4 안쪽 화면에 머리가 아직 없으면 오늘 화면으로 간다", () => {
    openAt("/ja/app/me/settings/");
    pressBack();
    expect(push).toHaveBeenCalledWith("/ja/app");
  });

  it("AC-4 창이 겹쳐 있으면 맨 위 창 하나만 닫고 화면은 옮기지 않는다", () => {
    const closeSheet = vi.fn();
    const closeDialog = vi.fn();
    openAt(
      "/ja/app/report/",
      <>
        <Sheet title="봉투" closeLabel="닫기" onClose={closeSheet}>
          내용
        </Sheet>
        <Dialog title="지울까요?" onClose={closeDialog}>
          <button type="button">취소</button>
        </Dialog>
      </>,
    );
    pressBack();
    expect(closeDialog).toHaveBeenCalledOnce();
    expect(closeSheet).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("AC-4 문서 순서와 달라도 화면에서 맨 위에 있는 창을 닫는다", () => {
    const closeUpper = vi.fn();
    const closeLower = vi.fn();
    openAt(
      "/ja/app/",
      <>
        <Dialog title="위" onClose={closeUpper}>
          위
        </Dialog>
        <Dialog title="아래" onClose={closeLower}>
          아래
        </Dialog>
      </>,
    );
    document.elementFromPoint = () => screen.getByRole("dialog", { name: "위" });
    pressBack();
    Reflect.deleteProperty(document, "elementFromPoint");
    expect(closeUpper).toHaveBeenCalledOnce();
    expect(closeLower).not.toHaveBeenCalled();
  });

  it("AC-4 닫을 수 없는 창은 그대로 있고 앱도 물러나지 않는다", () => {
    openAt("/ja/app/", <Dialog title="새 버전">안내</Dialog>);
    pressBack();
    expect(screen.getByRole("dialog", { name: "새 버전" })).toHaveProperty("open", true);
    expect(native.minimize).not.toHaveBeenCalled();
  });

  it("AC-10 iOS에서는 듣지 않는다", () => {
    native.platform = "ios";
    openAt("/ja/app/");
    expect(native.listener).toBeNull();
  });

  it("화면이 사라지면 그만 듣는다", async () => {
    const { unmount } = openAt("/ja/app/");
    unmount();
    await Promise.resolve();
    expect(native.listener).toBeNull();
  });
});
