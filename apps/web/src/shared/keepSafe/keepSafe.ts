/** 홈 화면에 두는 방법 시트의 탭. 기기에 맞는 탭을 먼저 연다 */
export const KEEP_SAFE_WAYS = ["ios", "android", "inApp"] as const;
export type KeepSafeWay = (typeof KEEP_SAFE_WAYS)[number];

// 저장소가 바깥 브라우저와 따로인 앱 안 브라우저: 인스타그램, 페이스북과 메신저, X, 틱톡, LINE, 카카오톡, 네이버, 다음, 밴드,
// 그리고 이름을 밝히지 않는 Android 웹뷰("; wv)"). 앱마다 쓰는 대소문자 그대로 맞춘다
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Twitter|TikTok|musical_ly|BytedanceWebview|Line\/|KAKAOTALK|NAVER\(inapp|DaumApps|BAND\/|; wv\)/;

type Device = { userAgent: string; standalone: boolean; touch: boolean };

/**
 * 이 기기에 먼저 보일 방법. 홈 화면에서 연 앱이나 홈 화면이 없는 데스크톱이면 null이고, 안내 줄도 오지 않는다.
 */
export function keepSafeWay({ userAgent, standalone, touch }: Device): KeepSafeWay | null {
  if (standalone) return null;
  if (IN_APP.test(userAgent)) return "inApp";
  const isIPhoneOrIPad = /iPhone|iPad|iPod/.test(userAgent);
  // iPadOS Safari는 Mac처럼 보이므로 터치 화면인지로 가른다
  const isIPadAsMac = /Macintosh/.test(userAgent) && touch;
  if (isIPhoneOrIPad || isIPadAsMac) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return null;
}

/** 지금 브라우저에서 본 방법. 오늘 화면은 저장소를 읽은 뒤 브라우저에서만 그려지므로 navigator를 바로 본다 */
export function currentKeepSafeWay(): KeepSafeWay | null {
  if (typeof navigator === "undefined") return null;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches === true || (navigator as { standalone?: boolean }).standalone === true;
  return keepSafeWay({ userAgent: navigator.userAgent, standalone, touch: navigator.maxTouchPoints > 1 });
}

/**
 * 앱 안 브라우저에서 바깥 브라우저로 여는 주소. LINE은 주소에 openExternalBrowser=1을 붙이면 바깥 브라우저로 열고,
 * Android 웹뷰는 Chrome으로 여는 intent 주소가 있다. 다른 앱 안 브라우저는 길이 없어 null이다(안내 시트를 연다).
 */
export function outsideBrowserUrl(userAgent: string, href: string): { kind: "line" | "chrome"; url: string } | null {
  const url = new URL(href);
  if (/Line\//.test(userAgent)) {
    url.searchParams.set("openExternalBrowser", "1");
    return { kind: "line", url: url.toString() };
  }
  if (/Android/.test(userAgent) && IN_APP.test(userAgent)) {
    return { kind: "chrome", url: `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;end` };
  }
  return null;
}
