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
}
