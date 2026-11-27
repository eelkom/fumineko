/**
 * 브라우저에 실으면 안 되는 서버 전용 키인가. 새 비밀 키(sb_secret_)와 옛 service_role JWT다.
 * NEXT_PUBLIC_ 값은 빌드할 때 공개 JS에 박히므로, 공개 키 자리에 이런 키가 오면 빌드와 앱 모두 막는다.
 * 빌드 설정(next.config.ts)도 가져오므로 다른 의존성 없이 둔다.
 */
export function isServerOnlyKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const [, payload] = key.split(".");
  if (!payload) return false;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return (JSON.parse(json) as { role?: unknown }).role === "service_role";
  } catch {
    return false;
  }
}
