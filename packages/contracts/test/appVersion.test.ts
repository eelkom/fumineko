import { describe, expect, it } from "vitest";
import { appVersionPolicySchema, isBelowMinVersion } from "../src/appVersion";

describe("AC-1 앱 버전 비교", () => {
  it.each([
    ["1.0", "1.0.1", true],
    ["1.0.1", "1.2", true],
    ["1.2", "1.10", true],
    ["0.9", "1", true],
    ["1.0", "1.0.0", false],
    ["1.0.0", "1.0", false],
    ["1.10", "1.2", false],
    ["2.0", "1.9.9", false],
  ])("%s 는 %s 보다 낮다: %s", (current, min, below) => {
    expect(isBelowMinVersion(current, min)).toBe(below);
  });

  it.each([
    ["", "9.0"],
    ["1.0", ""],
    ["1.0-beta", "9.0"],
    ["1.0", "latest"],
    ["1..0", "9"],
    [" 1.0", "9"],
  ])("형식이 틀리면(%j, %j) 낮지 않다고 본다", (current, min) => {
    expect(isBelowMinVersion(current, min)).toBe(false);
  });
});

describe("AC-2 정책 응답 모양", () => {
  it("최소 버전과 스토어 주소를 빈 값까지 받는다", () => {
    expect(appVersionPolicySchema.safeParse({ minVersion: "1.0", storeUrl: null }).success).toBe(true);
    expect(appVersionPolicySchema.safeParse({ minVersion: null, storeUrl: null }).success).toBe(true);
  });

  it("모양이 다르면 받지 않는다", () => {
    expect(appVersionPolicySchema.safeParse(null).success).toBe(false);
    expect(appVersionPolicySchema.safeParse({ minVersion: 1 }).success).toBe(false);
  });
});
