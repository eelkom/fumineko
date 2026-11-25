import { afterEach, describe, expect, it, vi } from "vitest";
import { isSiteConfigured, siteUrl } from "./siteUrl";

afterEach(() => vi.unstubAllEnvs());

describe("사이트 주소", () => {
  it("AC-2 값이 없으면 로컬 주소이고 공개 주소가 정해지지 않은 것으로 본다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl()).toBe("http://localhost:3000");
    expect(isSiteConfigured()).toBe(false);
  });

  it("AC-2 값이 있으면 끝의 빗금을 뗀 origin을 쓴다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/");
    expect(siteUrl()).toBe("https://example.com");
    expect(isSiteConfigured()).toBe(true);
  });

  it("AC-2 경로가 붙었거나 http(s)가 아니면 빌드를 멈춘다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/ko");
    expect(() => siteUrl()).toThrow(/origin/);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "ftp://example.com");
    expect(() => siteUrl()).toThrow(/http/);
  });
});
