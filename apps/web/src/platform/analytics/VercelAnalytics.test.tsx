import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({ default: () => () => <i data-testid="reporter" /> }));

const { VercelAnalytics } = await import("./VercelAnalytics");

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Vercel 방문 통계 붙이기", () => {
  it("AC-1 Vercel 운영 배포에서만 붙인다", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    expect(render(<VercelAnalytics />).queryByTestId("reporter")).not.toBeNull();
  });

  it("AC-1 미리보기, E2E 빌드, 개발 서버에서는 붙이지 않는다", () => {
    for (const env of ["preview", "development", ""]) {
      vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", env);
      expect(render(<VercelAnalytics />).queryByTestId("reporter")).toBeNull();
      cleanup();
    }
  });
});
