import { DEFAULT_LOCALE, isLocale, type Locale } from "@nobinobi/i18n/locales";

/** Accept-Language를 q값 내림차순(같으면 적힌 순)으로 읽어 지원하는 첫 언어를 고른다. `ja-JP`는 ja로 본다 */
function fromAcceptLanguage(header: string): Locale | undefined {
  return header
    .split(",")
    .map((part, order) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { base: tag.trim().split("-")[0]?.toLowerCase() ?? "", q: q ? Number(q.slice(2)) : 1, order };
    })
    .filter(({ base, q }) => base && base !== "*" && q > 0)
    .sort((a, b) => b.q - a.q || a.order - b.order)
    .map(({ base }) => base)
    .find(isLocale);
}

/** 언어 없는 주소로 들어왔을 때 열 언어. 고른 언어(쿠키) → 브라우저 언어 → 기본 언어 */
export function pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (cookie && isLocale(cookie)) return cookie;
  return (acceptLanguage && fromAcceptLanguage(acceptLanguage)) || DEFAULT_LOCALE;
}
