/** 앱 안에서 고른 언어를 남기는 기기 기억(`deviceMemory`) 이름. 앱 묶음의 첫 파일(`scripts/app-export.mjs`가 만든다)이 읽는다 */
export const APP_LOCALE_MEMORY = "locale";

/**
 * 앱을 켤 때 열 언어. 앱 안에서 고른 언어 → 기기 언어(`ja-JP`는 ja) → 기본 언어.
 * 앱 묶음의 첫 파일에 이 함수의 소스를 그대로 넣으므로 바깥 이름을 쓰지 않고 오래된 문법만 쓴다
 */
export function pickStartLocale(saved: string | null, languages: readonly string[], locales: readonly string[], fallback: string): string {
  if (saved && locales.indexOf(saved) >= 0) return saved;
  for (let i = 0; i < languages.length; i++) {
    const base = (String(languages[i]).split("-")[0] || "").toLowerCase();
    if (locales.indexOf(base) >= 0) return base;
  }
  return fallback;
}
