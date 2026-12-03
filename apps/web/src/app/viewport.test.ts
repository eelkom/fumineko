import { describe, expect, it } from "vitest";
import { appViewport } from "./viewport";

describe("뷰포트", () => {
  it("화면 끝까지 덮어 홈 화면 웹 앱에서 안전 영역 값을 받는다(루트 레이아웃이 내보낸다)", () => {
    expect(appViewport).toEqual({ width: "device-width", initialScale: 1, viewportFit: "cover" });
  });
});
