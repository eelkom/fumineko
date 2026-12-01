import { isLocale } from "@fumineko/i18n/locales";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { pickLocale } from "./i18n/detectLocale";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, REMEMBER_PARAM } from "./i18n/cookie";
import { routing } from "./i18n/routing";

// 언어가 붙은 주소는 그대로 연다. 공유 링크 하나가 고른 언어를 지우지 않도록 routing에서 next-intl 쿠키를 꺼 두었다
const localized = createMiddleware(routing);
/** 예전 돌아보기 주간 보기의 쿼리 이름 */
const REPORT_VIEW_PARAM = "view";

/** 사람마다 다른 곳으로 보내는 응답이라 공유 캐시에 남기지 않는다 */
const redirect = (url: URL) => {
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};

/**
 * 언어가 붙은 주소는 그대로, 언어 없는 주소는 고른 언어나 브라우저 언어의 같은 경로로 보낸다(ADR 0008).
 * 언어만 있는 주소(`/ko`)는 그 언어의 웹 앱 첫 화면(`/ko/app`)으로 보낸다.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";
  const locale = firstSegment.toLowerCase();
  if (isLocale(locale) && request.nextUrl.searchParams.has(REMEMBER_PARAM)) {
    // 언어 메뉴로 고른 언어. 링크만으로(자바스크립트 없이도) 기억되도록 서버가 쿠키를 쓴다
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
  // 별도 첫 페이지는 없고 웹 앱 첫 화면이 그 자리다. 나중에 소개 페이지를 둘 수 있어 임시 이동(307)으로 보낸다.
  // `/KO`처럼 대소문자만 다른 주소도 한 번에 바른 표기의 첫 화면으로 보낸다
  if (isLocale(locale) && pathname.toLowerCase() === `/${locale}`) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/app`;
    return redirect(url);
  }
  // 돌아보기는 월간 하나다. 예전 주간 주소(`?view=week`)는 보기만 떼어 월간으로 보낸다
  const isOldWeekReport = isLocale(locale) && pathname === `/${locale}/app/report` && request.nextUrl.searchParams.get(REPORT_VIEW_PARAM) === "week";
  if (isOldWeekReport) {
    const url = request.nextUrl.clone();
    url.searchParams.delete(REPORT_VIEW_PARAM);
    return redirect(url);
  }
  // `/KO/app`처럼 대소문자만 다른 언어도 언어가 붙은 주소다. next-intl이 바른 표기로 옮긴다
  if (isLocale(locale)) return localized(request);

  const picked = pickLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  // 루트는 한 번에 웹 앱 첫 화면으로 보낸다
  const target = pathname === "/" ? "/app" : pathname;
  url.pathname = `/${picked}${target}`;
  return redirect(url);
}

export const config = { matcher: ["/((?!_next|_vercel|.*\\..*).*)"] };
