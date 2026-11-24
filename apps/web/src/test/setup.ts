import { vi } from "vitest";

/**
 * jsdom에 없는 브라우저 기능의 기본값. 동작 줄이기는 꺼져 있다고 본다.
 * 다른 값이 필요한 테스트는 그 테스트 안에서 바꾼다.
 */
if (typeof window !== "undefined") {
  window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  Element.prototype.scrollTo ??= vi.fn();
  Element.prototype.scrollIntoView ??= vi.fn();

  // jsdom에는 <dialog>의 모달 열기·닫기가 없다. 열림 상태와 close 이벤트만 흉내 낸다
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}
