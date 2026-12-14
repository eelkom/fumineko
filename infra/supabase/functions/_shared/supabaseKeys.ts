/**
 * 함수가 Supabase를 부를 때 쓰는 키. 플랫폼이 주는 새 키 목록(이름과 키의 JSON, 예: `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`)에서
 * `default`나 첫 키를 고르고, 그것이 없는 환경(옛 로컬 CLI)에서만 옛 키(`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)를 쓴다
 */
export function pickKey(keys: string | undefined, legacy: string | undefined): string | undefined {
  try {
    const parsed: unknown = keys ? JSON.parse(keys) : null;
    if (parsed && typeof parsed === "object") {
      const named = parsed as Record<string, unknown>;
      const key = named["default"] ?? Object.values(named)[0];
      if (typeof key === "string" && key) return key;
    }
  } catch {
    // 읽을 수 없으면 옛 키로 간다
  }
  return legacy || undefined;
}
