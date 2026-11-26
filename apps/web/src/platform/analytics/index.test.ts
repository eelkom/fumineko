import { describe, expect, it } from "vitest";
import { hasGpcOptOut } from "./index";

describe("분석 입구", () => {
  it("AC-3 브라우저가 GPC 신호를 보내면 수집하지 않는다", () => {
    expect(hasGpcOptOut({ globalPrivacyControl: true } as never)).toBe(true);
    expect(hasGpcOptOut({ globalPrivacyControl: false } as never)).toBe(false);
    expect(hasGpcOptOut({} as never)).toBe(false);
    expect(hasGpcOptOut(undefined)).toBe(false);
  });
});
