import { isBelowMinVersion, STORE_URL_PREFIXES, type AppPlatform, type AppVersionPolicy } from "@fumineko/contracts/appVersion";
import { reportError } from "@/platform/reportError";
import { VersionPolicyError } from "@/platform/supabase/versionPolicy";
import type { NativeApp } from "./nativeApp";

/** 앞으로 돌아왔을 때 다시 확인하는 간격. 마지막 시도(성공이든 실패든)에서 잰다 */
export const RECHECK_AFTER_MS = 60 * 60 * 1000;

/** 확인 결과. ok는 그대로 쓴다, update는 막고 안내한다, unknown은 읽지 못해 지금 상태를 둔다 */
export type UpdateCheck = { kind: "ok" } | { kind: "update"; storeUrl: string | null } | { kind: "unknown" };

/** 그 플랫폼 스토어 주소일 때만 버튼에 쓴다 */
const trustedStoreUrl = (platform: AppPlatform, url: string | null) => (url?.startsWith(STORE_URL_PREFIXES[platform]) ? url : null);

/**
 * 앱 버전을 최소 지원 버전과 비교한다. 읽지 못하거나(브라우저, 오프라인, 오류) 최소 버전이 비어 있으면 막지 않는다.
 * 읽지 못한 실패는 이 함수가 reportError로 종류만 알린다(오프라인은 알리지 않는다)
 */
export async function checkAppUpdate(app: Pick<NativeApp, "read">, readPolicy: (platform: AppPlatform) => Promise<AppVersionPolicy>): Promise<UpdateCheck> {
  let native: Awaited<ReturnType<NativeApp["read"]>>;
  let policy: AppVersionPolicy;
  try {
    native = await app.read();
    if (!native) return { kind: "unknown" };
    policy = await readPolicy(native.platform);
  } catch (error) {
    const offline = error instanceof VersionPolicyError && error.kind === "network";
    if (!offline) {
      reportError(new Error(`app update check: ${error instanceof VersionPolicyError ? error.kind : "app info"}`));
    }
    return { kind: "unknown" };
  }
  // 운영자가 값을 비우면 막지 않는다(이미 뜬 안내도 거둔다)
  if (!policy.minVersion) return { kind: "ok" };
  return isBelowMinVersion(native.version, policy.minVersion)
    ? {
        kind: "update",
        storeUrl: trustedStoreUrl(native.platform, policy.storeUrl),
      }
    : { kind: "ok" };
}
