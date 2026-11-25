/** 언어 메뉴로 고른 언어를 기억하는 쿠키. proxy.ts만 쓰고 읽는다 */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** 언어 메뉴 링크에 붙는 표시. proxy.ts가 이것을 보면 그 주소의 언어를 기억하고 표시를 뗀 주소로 보낸다 */
export const REMEMBER_PARAM = "remember";
