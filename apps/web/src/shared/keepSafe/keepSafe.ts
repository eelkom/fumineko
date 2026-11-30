import { appPath } from "@/shared/lib/appPaths";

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

/**
 * 이 앱 안 브라우저에서 Google 로그인이 되는가. iPhone과 iPad 앱 안 브라우저는 된다.
 * Android 웹뷰는 Google이 막을 수 있어 거짓으로 본다. 앱 안 브라우저가 아니면 거짓이다.
 * Mac처럼 보이는 iPad는 터치 화면인지(touch)로 가른다.
 */
export const inAppLoginWorks = (userAgent: string, touch = false): boolean =>
  IN_APP.test(userAgent) && (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touch));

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
    // Android는 intent 주소의 마지막 # 앞을 연 주소로 읽으므로 # 뒤(이어받기 봉투)가 그대로 간다
    return { kind: "chrome", url: `intent://${url.host}${url.pathname}${url.search}${url.hash}#Intent;scheme=https;package=com.android.chrome;end` };
  }
  return null;
}

/** iPhone에서 Safari로 여는 주소(iOS 17부터). 앱 안 브라우저가 막기도 해서 주소 복사를 늘 함께 준다 */
export const safariUrl = (href: string): string => `x-safari-${href}`;

/** 이어받기 봉투를 담는 # 뒤 이름 */
const HANDOFF_HASH = "#h=";

/** 이어받기 링크가 이어 가는 UTM. 처음 들어온 채널과 소재(분석의 channel, creative)만 읽는 데 쓴다 */
const CARRIED_UTM = ["utm_source", "utm_content"] as const;

/**
 * 오늘 봉투를 들고 가는 이어받기 링크. 봉투는 # 뒤에만 담아 서버로 가지 않고, 오늘 화면을 연다.
 * 처음 들어온 채널이 바깥 브라우저에서도 이어지도록 주소의 utm_source와 utm_content는 그대로 달고, 다른 쿼리는 버린다.
 * encoded는 domain encodeHandoff가 만든 글자다.
 */
export function handoffLink(href: string, locale: string, encoded: string): string {
  const from = new URL(href);
  const carried = new URLSearchParams();
  for (const name of CARRIED_UTM) {
    const value = from.searchParams.get(name);
    if (value) carried.set(name, value);
  }
  const search = carried.size ? `?${carried}` : "";
  return `${from.origin}${appPath(locale, "/app")}${search}${HANDOFF_HASH}${encoded}`;
}

/** 주소에 이어받기 봉투가 있으면 그 글자, 없으면 null. 주소는 그대로 둔다(봉투를 저장한 뒤 clearHandoffHash로 지운다) */
export function readHandoffText(): string | null {
  if (typeof location === "undefined" || !location.hash.startsWith(HANDOFF_HASH)) return null;
  return location.hash.slice(HANDOFF_HASH.length);
}

/** 주소의 이어받기 봉투를 지운다(새로 고치거나 주소를 공유해도 다시 담기지 않게). 봉투가 없으면 주소는 그대로다 */
export function clearHandoffHash(): void {
  if (readHandoffText() === null) return;
  history.replaceState(history.state, "", location.pathname + location.search);
}
