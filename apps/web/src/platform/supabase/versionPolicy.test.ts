import { describe, expect, it, vi } from "vitest";
import { fetchVersionPolicy, VERSION_POLICY_TIMEOUT_MS, VersionPolicyError } from "./versionPolicy";

const config = { url: "https://example.supabase.co", key: "sb_publishable_x" };
const respond = (body: unknown, init: ResponseInit = {}) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), init));
const failure = async (p: Promise<unknown>) => {
  const error: unknown = await p.catch((e: unknown) => e);
  return error instanceof VersionPolicyError ? error.kind : error;
};

describe("최소 지원 버전 읽기", () => {
  it("AC-2 계약 함수를 공개 키로 플랫폼만 담아 부르고 응답을 돌려준다", async () => {
    const fetchImpl = respond({ minVersion: "1.0", storeUrl: null });
    await expect(fetchVersionPolicy(config, "ios", { fetchImpl })).resolves.toEqual({ minVersion: "1.0", storeUrl: null });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/app_version_policy");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ apikey: "sb_publishable_x", "Content-Type": "application/json" });
    expect(init?.body).toBe('{"platform":"ios"}');
  });

  it("AC-6 오프라인, 서버 오류, 모양이 다른 응답은 종류를 담아 던진다", async () => {
    const offline = vi.fn<typeof fetch>(async () => Promise.reject(new TypeError("Load failed")));
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: offline }))).toBe("network");
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: respond({}, { status: 500 }) }))).toBe("http");
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: respond(null) }))).toBe("shape");
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: respond({ minVersion: 2 }) }))).toBe("shape");
    const notJson = vi.fn<typeof fetch>(async () => new Response("<html>"));
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: notJson }))).toBe("shape");
  });

  it("AC-6 정한 시간 안에 답이 없으면 timeout으로 던진다", async () => {
    const hang = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: hang, timeoutMs: 10 }))).toBe("timeout");
    const aborted = vi.fn<typeof fetch>(async () => Promise.reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    expect(await failure(fetchVersionPolicy(config, "ios", { fetchImpl: aborted }))).toBe("timeout");
  });

  it("AC-6 기다리는 시간은 5초다", () => {
    expect(VERSION_POLICY_TIMEOUT_MS).toBe(5000);
  });
});
