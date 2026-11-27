import { afterEach, describe, expect, it, vi } from "vitest";
import { supabaseConfig } from "./config";
import { isServerOnlyKey } from "./publicKey";

const jwt = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload)).replace(/=+$/, "")}.sig`;
afterEach(() => vi.unstubAllEnvs());

describe("공개 키 자리에 서버 전용 키가 오면 막는다", () => {
  it("AC-4 비밀 키와 옛 service_role 키는 서버 전용이고, 공개 키와 옛 anon 키는 아니다", () => {
    expect(isServerOnlyKey("sb_secret_abc")).toBe(true);
    expect(isServerOnlyKey(jwt({ role: "service_role" }))).toBe(true);
    expect(isServerOnlyKey("sb_publishable_abc")).toBe(false);
    expect(isServerOnlyKey(jwt({ role: "anon" }))).toBe(false);
  });

  it("AC-4 공개 키 칸에 비밀 키가 있으면 앱은 Supabase를 열지 않는다(로그인을 숨긴다)", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_abc");
    expect(supabaseConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc");
    expect(supabaseConfig()).toEqual({ url: "https://example.supabase.co", key: "sb_publishable_abc" });
  });
});
