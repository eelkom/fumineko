import { describe, expect, it, vi } from "vitest";
import { createErrorReporter } from "./reportError";

describe("오류 보고 입구", () => {
  it("오류 수집을 붙이기 전의 오류는 모았다가 붙이면 순서대로 넘기고, 그 뒤로는 바로 넘긴다", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { reportError, connect } = createErrorReporter();
    const first = new Error("first");
    const second = Object.assign(new Error("second"), { digest: "d1" });
    reportError(first);
    reportError(second);
    const capture = vi.fn();
    connect(capture);
    const third = new Error("third");
    reportError(third);
    expect(capture.mock.calls).toEqual([[first], [second], [third]]);
  });

  it("붙이기 전에는 최근 20개만 모은다", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { reportError, connect } = createErrorReporter();
    for (let i = 0; i < 25; i++) reportError(new Error(`e${i}`));
    const capture = vi.fn();
    connect(capture);
    expect(capture).toHaveBeenCalledTimes(20);
    expect(capture.mock.calls[0]?.[0]).toMatchObject({ message: "e5" });
  });

  it("서버에서 그릴 때는 모으지 않는다", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { reportError, connect } = createErrorReporter({ isBrowser: () => false });
    reportError(new Error("ssr"));
    const capture = vi.fn();
    connect(capture);
    expect(capture).not.toHaveBeenCalled();
  });
});
