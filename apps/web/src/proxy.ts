import { isLocale } from "@nobinobi/i18n/locales";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { pickLocale } from "./i18n/detectLocale";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, REMEMBER_PARAM } from "./i18n/cookie";
import { routing } from "./i18n/routing";

// 언어가 붙은 주소는 그대로 연다. 공유 링크 하나가 고른 언어를 지우지 않도록 routing에서 next-intl 쿠키를 꺼 두었다
const localized = createMiddleware(routing);

/** 사람마다 다른 곳으로 보내는 응답이라 공유 캐시에 남기지 않는다 */
const redirect = (url: URL) => {
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};

/** 언어가 붙은 주소는 그대로, 언어 없는 주소는 고른 언어나 브라우저 언어의 같은 경로로 보낸다(ADR 0008) */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";
  const locale = firstSegment.toLowerCase();
  if (isLocale(locale) && request.nextUrl.searchParams.has(REMEMBER_PARAM)) {
    // 언어 메뉴로 고른 언어. 화면이 준비되기 전에 눌러도 기억되도록 서버가 쿠키를 쓴다
    const url = request.nextUrl.clone();
    url.searchParams.delete(REMEMBER_PARAM);
    const response = redirect(url);
    response.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
    return response;
  }
  // `/KO/app`처럼 대소문자만 다른 언어도 언어가 붙은 주소다. next-intl이 바른 표기로 옮긴다
  if (isLocale(locale)) return localized(request);

  const picked = pickLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${picked}${pathname === "/" ? "" : pathname}`;
  return redirect(url);
}

export const config = { matcher: ["/((?!_next|_vercel|.*\\..*).*)"] };
