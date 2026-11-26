import { afterEach, describe, expect, it, vi } from "vitest";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
});

/** 모듈마다 오류 입구 상태가 있으므로 테스트마다 새로 불러온다 */
const load = async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { startErrorReporting } = await import("./start");
  const { reportError } = await import("../reportError");
  return { startErrorReporting, reportError };
};

describe("브라우저 오류 수집 시작", () => {
  it("꺼져 있으면 SDK를 불러오지 않는다", async () => {
    const { startErrorReporting } = await load();
    const start = vi.fn();
    startErrorReporting({ enabled: false, start });
    await settle();
    expect(start).not.toHaveBeenCalled();
  });

  it("SDK를 붙이기 전에 잡히지 않은 오류와 화면이 알린 오류를 붙인 뒤 넘긴다", async () => {
    const { startErrorReporting, reportError } = await load();
    const capture = vi.fn();
    let resolve!: (c: typeof capture) => void;
    const start = vi.fn(() => new Promise<typeof capture>((r) => (resolve = r)));
    startErrorReporting({ enabled: true, start });
    const early = new Error("before sentry");
    window.dispatchEvent(new ErrorEvent("error", { error: early }));
    reportError(new Error("from screen"));
    expect(capture).not.toHaveBeenCalled();

    resolve(capture);
    await settle();
    expect(capture.mock.calls.map(([e]) => (e as Error).message)).toEqual(["before sentry", "from screen"]);

    // 붙인 뒤로는 Sentry가 잡히지 않은 오류를 직접 받으므로 따로 넘기지 않는다
    const quiet = (event: Event) => event.preventDefault();
    window.addEventListener("error", quiet);
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("after"), cancelable: true }));
    window.removeEventListener("error", quiet);
    expect(capture).toHaveBeenCalledTimes(2);
  });
});
