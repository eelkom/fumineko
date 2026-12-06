import { afterEach, describe, expect, it, vi } from "vitest";

const supabase = vi.hoisted(() => ({
  session: null as { user: unknown } | null,
  onChange: null as ((event: string, session: { user: unknown } | null) => void) | null,
}));
const analytics = vi.hoisted(() => ({ markInternalDevice: vi.fn() }));

vi.mock("@/platform/analytics", () => analytics);
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: supabase.session }, error: null }),
      onAuthStateChange: (cb: NonNullable<typeof supabase.onChange>) => {
        supabase.onChange = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  }),
}));

const { createSupabaseServices, isOperatorAccount } = await import("./client");
const services = () => createSupabaseServices({ url: "https://example.supabase.co", key: "sb_publishable_test" });

afterEach(() => {
  analytics.markInternalDevice.mockClear();
  supabase.session = null;
});

describe("운영자 계정", () => {
  it("app_metadata.internal이 참일 때만 운영자다", () => {
    expect(isOperatorAccount({ app_metadata: { internal: true } })).toBe(true);
    expect(isOperatorAccount({ app_metadata: { internal: "true" } })).toBe(false);
    expect(isOperatorAccount({ app_metadata: {} })).toBe(false);
    expect(isOperatorAccount(null)).toBe(false);
  });

  it("AC-6 이미 있던 운영자 세션을 읽으면 이 브라우저를 내 기기로 표시한다", async () => {
    supabase.session = { user: { id: "u1", app_metadata: { internal: true } } };
    await services().auth.current();
    expect(analytics.markInternalDevice).toHaveBeenCalledOnce();
  });

  it("AC-6 운영자 계정으로 새로 로그인하면 표시하고, 일반 계정은 표시를 바꾸지 않는다", () => {
    const listener = vi.fn();
    services().auth.onChange(listener);
    supabase.onChange?.("SIGNED_IN", { user: { id: "u2", app_metadata: { provider: "google" } } });
    expect(analytics.markInternalDevice).not.toHaveBeenCalled();
    supabase.onChange?.("SIGNED_IN", { user: { id: "u1", app_metadata: { internal: true } } });
    expect(analytics.markInternalDevice).toHaveBeenCalledOnce();
    expect(listener.mock.calls).toEqual([[{ id: "u2" }], [{ id: "u1" }]]);
  });
});

describe("운영자 계정 로그인과 내 기기 표시", () => {
  it("AC-6 운영자 세션을 읽은 브라우저는 실제로 내 기기가 된다", async () => {
    const { createInternalDevice } = await import("@/platform/analytics/internalDevice");
    const data = new Map<string, string>();
    const device = createInternalDevice({ recall: (k) => data.get(k) ?? null, remember: (k, v) => void data.set(k, v) });
    analytics.markInternalDevice.mockImplementation(() => device.markByAccount());
    supabase.session = { user: { id: "u1", app_metadata: { internal: true } } };
    expect(device.isInternal()).toBe(false);
    await services().auth.current();
    expect(device.isInternal()).toBe(true);
    analytics.markInternalDevice.mockReset();
  });
});
