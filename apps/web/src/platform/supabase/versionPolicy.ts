import { APP_VERSION_POLICY_FUNCTION, appVersionPolicySchema, type AppPlatform, type AppVersionPolicy, type AppVersionPolicyRequest } from "@fumineko/contracts/appVersion";
import type { SupabaseConfig } from "./config";

/** 최소 버전을 기다리는 시간. 넘기면 막지 않고 연다 */
export const VERSION_POLICY_TIMEOUT_MS = 5000;

/** 읽지 못한 종류. 오프라인(network)은 알리지 않는다 */
export type VersionPolicyFailure = "network" | "timeout" | "http" | "shape";

export class VersionPolicyError extends Error {
  constructor(readonly kind: VersionPolicyFailure) {
    super(`version policy: ${kind}`);
    this.name = "VersionPolicyError";
  }
}

/**
 * 최소 지원 버전과 스토어 주소를 계약 함수로 읽는다. 로그인 세션이 필요 없어 SDK를 띄우지 않고 공개 키로 REST를 부른다.
 * 실패하면 종류를 담은 VersionPolicyError를 던진다
 */
export async function fetchVersionPolicy(
  { url, key }: SupabaseConfig,
  platform: AppPlatform,
  { fetchImpl = fetch, timeoutMs = VERSION_POLICY_TIMEOUT_MS }: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<AppVersionPolicy> {
  const body: AppVersionPolicyRequest = { platform };
  let response: Response;
  let json: unknown;
  try {
    response = await fetchImpl(`${url}/rest/v1/rpc/${APP_VERSION_POLICY_FUNCTION}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new VersionPolicyError("http");
    json = await response.json();
  } catch (error) {
    if (error instanceof VersionPolicyError) throw error;
    // 이 요청을 끊는 것은 시간 제한뿐이라, 웹뷰가 AbortError로 거절해도 시간 초과로 본다
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new VersionPolicyError("timeout");
    if (error instanceof SyntaxError) throw new VersionPolicyError("shape");
    throw new VersionPolicyError("network");
  }
  const parsed = appVersionPolicySchema.safeParse(json);
  if (!parsed.success) throw new VersionPolicyError("shape");
  return parsed.data;
}
