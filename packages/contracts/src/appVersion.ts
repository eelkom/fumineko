import * as z from "zod/mini";

/**
 * 앱이 켜질 때 최소 지원 버전과 스토어 주소를 읽는 계약. 지금은 Supabase DB 함수이고, 자체 서버로 옮기면 같은 이름과 모양의 API가 된다.
 * 로그인하지 않은 사람도 부른다. 옛 앱이 이 계약으로 업데이트 안내를 받아야 하므로 이름, 인자, 돌려주는 모양은 바꾸지 않고 더하기만 한다
 */
export const APP_VERSION_POLICY_FUNCTION = "app_version_policy";

export const APP_PLATFORMS = ["ios", "android"] as const;
export type AppPlatform = (typeof APP_PLATFORMS)[number];

export type AppVersionPolicyRequest = { platform: AppPlatform };

/** 그 플랫폼의 최소 지원 버전과 스토어 주소. 정하지 않았으면 빈 값(null)이다 */
export const appVersionPolicySchema = z.object({
  minVersion: z.nullable(z.string()),
  storeUrl: z.nullable(z.string()),
});
export type AppVersionPolicy = z.infer<typeof appVersionPolicySchema>;

/** 플랫폼마다 믿는 스토어 주소의 시작. 서버 값이 이것으로 시작하지 않으면 버튼을 두지 않는다 */
export const STORE_URL_PREFIXES: Record<AppPlatform, string> = {
  ios: "https://apps.apple.com/",
  android: "https://play.google.com/",
};

/** 버전 형식. infra/supabase 마이그레이션의 min_version check와 같게 둔다 */
const VERSION = /^\d+(\.\d+)*$/;

/**
 * 앱 버전이 최소 버전보다 낮은가. 점으로 나눈 숫자를 앞에서부터 비교하고 빠진 자리는 0으로 본다(`1.0` = `1.0.0`).
 * 둘 중 하나라도 형식이 틀리면 막지 않도록 낮지 않다고 본다
 */
export function isBelowMinVersion(current: string, min: string): boolean {
  if (!VERSION.test(current) || !VERSION.test(min)) return false;
  const a = current.split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff < 0;
  }
  return false;
}
