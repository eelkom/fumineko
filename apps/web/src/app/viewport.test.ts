import { afterEach, describe, expect, it, vi } from "vitest";
import { rootViewport } from "./viewport";

describe("뷰포트", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("AC-1 앱 빌드는 같은 뷰포트에 확대를 막는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "app");
    vi.resetModules();
    const { rootViewport: app } = await import("./viewport");
    expect(app).toEqual({
      width: "device-width",
      initialScale: 1,
      viewportFit: "cover",
      maximumScale: 1,
      userScalable: false,
    });
  });

  it("AC-4 웹은 화면 끝까지 덮어 홈 화면 웹 앱에서 안전 영역 값을 받고, 확대는 막지 않는다", () => {
    expect(rootViewport).toEqual({ width: "device-width", initialScale: 1, viewportFit: "cover" });
  });
});
