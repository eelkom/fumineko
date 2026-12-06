import { CREATIVES, type CHANNELS, type EventMap } from "@fumineko/analytics";

type Channel = (typeof CHANNELS)[number];
/** 주소에서 읽은 처음 들어온 채널과 소재 */
export type Utm = Pick<EventMap["app_first_opened"], "channel" | "creative">;

/** UTM이 없는 첫 방문 */
export const NO_UTM: Utm = { channel: "direct", creative: "none" };

/** 광고와 SNS가 쓰는 utm_source 값. 줄임말은 같은 채널로 본다 */
const SOURCES = new Map<string, Channel>([
  ["instagram", "instagram"],
  ["ig", "instagram"],
  ["tiktok", "tiktok"],
  ["youtube", "youtube"],
  ["yt", "youtube"],
  ["threads", "threads"],
  ["kakao", "kakao"],
  ["kakaotalk", "kakao"],
]);

const isCreative = (value: string): value is Utm["creative"] => value !== "none" && (CREATIVES as readonly string[]).includes(value);

/**
 * 주소의 UTM을 고정된 목록으로 접는다. 출처가 없으면 direct, 목록 밖이면 other이고 소재는 a, b, c가 아니면 none이다.
 * 읽은 글자는 그대로 보내지 않고 목록의 값만 돌려준다(자유 문자열을 분석에 싣지 않는다).
 */
export function readUtm(search: string): Utm {
  const params = new URLSearchParams(search);
  const source = params.get("utm_source")?.trim().toLowerCase() ?? "";
  const content = params.get("utm_content")?.trim().toLowerCase() ?? "";
  return { channel: source === "" ? "direct" : (SOURCES.get(source) ?? "other"), creative: isCreative(content) ? content : "none" };
}

/** 들어온 사이트. 그 도메인이거나 점으로 끊긴 하위 도메인이면 맞는다 */
const REFERRER_HOSTS: readonly (readonly [string, Channel])[] = [
  ["instagram.com", "instagram"],
  ["threads.net", "threads"],
  ["threads.com", "threads"],
  ["tiktok.com", "tiktok"],
  ["youtube.com", "youtube"],
  ["youtu.be", "youtube"],
  ["kakao.com", "kakao"],
  ["kakaotalk.com", "kakao"],
  ["bing.com", "search"],
  ["duckduckgo.com", "search"],
  ["search.naver.com", "search"],
  ["search.daum.net", "search"],
  ["search.yahoo.com", "search"],
  ["search.yahoo.co.jp", "search"],
];

/** 안드로이드 앱이 바로 열어 준 경우의 들어온 곳(android-app://패키지) */
const ANDROID_APPS = new Map<string, Channel>([
  ["com.instagram.android", "instagram"],
  ["com.instagram.barcelona", "threads"],
  ["com.zhiliaoapp.musically", "tiktok"],
  ["com.ss.android.ugc.trill", "tiktok"],
  ["com.google.android.youtube", "youtube"],
  ["com.kakao.talk", "kakao"],
  ["com.google.android.googlequicksearchbox", "search"],
]);

/** 앱 안 브라우저 표시. 스레드는 인스타그램 표시도 함께 달고 오므로 먼저 본다 */
const IN_APP_BROWSERS: readonly (readonly [RegExp, Channel])[] = [
  [/Barcelona/, "threads"],
  [/Instagram/, "instagram"],
  [/TikTok|musical_ly|BytedanceWebview/, "tiktok"],
  [/KAKAOTALK/i, "kakao"],
];

const OWN_DOMAIN = "fumineko.com";
const isUnder = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** 들어온 사이트로 채널을 정한다. 들어온 곳이 없거나 우리 사이트(미리보기 배포 포함)면 null */
function channelFromReferrer(referrer: string, ownHost: string): Channel | null {
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (url.protocol === "android-app:") return ANDROID_APPS.get(url.hostname.toLowerCase()) ?? "other";
  const host = url.hostname.toLowerCase();
  if (!host || host === ownHost.toLowerCase() || isUnder(host, OWN_DOMAIN)) return null;
  if (host.split(".").includes("google")) return "search";
  return REFERRER_HOSTS.find(([domain]) => isUnder(host, domain))?.[1] ?? "other";
}

const channelFromUserAgent = (userAgent: string): Channel => IN_APP_BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "direct";

/** 처음 연 페이지에서 채널 판정에 쓰는 것. host는 지금 페이지의 호스트로, 미리보기 배포처럼 우리 사이트의 다른 주소에서 넘어온 것을 가린다 */
export interface Landing {
  search: string;
  referrer: string;
  userAgent: string;
  host: string;
}

/**
 * 처음 들어온 채널과 소재. UTM 출처가 있으면 그것이 이기고, 없으면 들어온 사이트, 그것도 없으면 앱 안 브라우저 종류로 정한다.
 * 들어온 사이트 주소와 사용자 에이전트 원문은 판정에만 쓰고 목록의 값만 돌려준다
 */
export function readChannel({ search, referrer, userAgent, host }: Landing): Utm {
  const utm = readUtm(search);
  if (utm.channel !== "direct") return utm;
  return { channel: channelFromReferrer(referrer, host) ?? channelFromUserAgent(userAgent), creative: utm.creative };
}

/** 지금 페이지에서 읽은 판정 재료 */
export const currentLanding = (): Landing => ({ search: location.search, referrer: document.referrer, userAgent: navigator.userAgent, host: location.hostname });
