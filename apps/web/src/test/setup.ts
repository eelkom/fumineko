import { beforeAll, vi } from "vitest";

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

/**
 * next/dynamic으로 늦게 불러오는 화면(시트, 축하 창)을 테스트가 시작하기 전에 모두 불러 둔다.
 * 실제 불러오기는 그대로 두고 불러오기 함수를 한 번 먼저 부를 뿐이다. 그러지 않으면 시트가 뜨기까지
 * 모듈을 읽고 변환하는 시간이 들어, 컴퓨터가 바쁠 때 findByRole의 기다림(1초)을 넘겨 가끔 실패한다.
 * 불러온 모듈 안의 dynamic도 같은 목록에 들어오므로 목록이 빌 때까지 기다린다. 미리 불러오다 실패하면 넘어가고,
 * 실패는 그 시트를 그리는 테스트에서 드러난다.
 */
const pendingLoads = new Set<Promise<unknown>>();

vi.mock("next/dynamic", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/dynamic")>();
  const dynamic = actual.default;
  return {
    ...actual,
    default: ((loader, options) => {
      if (typeof loader === "function") pendingLoads.add(Promise.resolve().then(loader).catch(() => undefined));
      return dynamic(loader, options);
    }) as typeof dynamic,
  };
});

beforeAll(async () => {
  while (pendingLoads.size > 0) {
    const loads = [...pendingLoads];
    pendingLoads.clear();
    await Promise.all(loads);
  }
});
