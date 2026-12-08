import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import { isAppBuild } from "../buildTarget";
import { SENTRY_ENABLED } from "./enabled";

/** 주소에서 검색어와 해시를 뗀다(전체 주소와 경로 모두) */
export const withoutQuery = (url: string): string => url.split(/[?#]/)[0] ?? "";

/**
 * 남길 기록(breadcrumb)은 화면 이동뿐이다. 누른 요소(버튼 이름에 캐릭터 이름이 실릴 수 있다), 콘솔, 요청 기록은 버린다.
 */
export function keepBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category !== "navigation") return null;
  const { from, to } = breadcrumb.data ?? {};
  return {
    ...breadcrumb,
    data: { ...(typeof from === "string" && { from: withoutQuery(from) }), ...(typeof to === "string" && { to: withoutQuery(to) }) },
  };
}

/**
 * 보내기 전에 사람과 요청에 관한 것을 뺀다: 사용자, 추가 데이터, 요청 본문·쿠키·헤더(기기를 알 수 있는 User-Agent만 남긴다), 주소와 서버 요청 경로의 검색어.
 * 오류 메시지와 stack은 거르지 않으므로 기록 본문과 캐릭터 이름을 오류 메시지에 넣지 않는다(reportError를 부르는 곳의 약속).
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const { request, breadcrumbs, ...rest } = event;
  const scrubbed: ErrorEvent = { ...rest };
  delete scrubbed.user;
  delete scrubbed.extra;
  if (request) {
    const userAgent = request.headers?.["User-Agent"] ?? request.headers?.["user-agent"];
    scrubbed.request = {
      ...(request.url && { url: withoutQuery(request.url) }),
      ...(request.method && { method: request.method }),
      ...(userAgent && { headers: { "User-Agent": userAgent } }),
    };
  }
  if (breadcrumbs) scrubbed.breadcrumbs = breadcrumbs.flatMap((b) => keepBreadcrumb(b) ?? []);
  // 서버 오류(onRequestError)는 요청 경로를 검색어째 contexts.nextjs에 싣는다
  const nextjs = event.contexts?.["nextjs"];
  if (nextjs && typeof nextjs["request_path"] === "string") {
    scrubbed.contexts = { ...event.contexts, nextjs: { ...nextjs, request_path: withoutQuery(nextjs["request_path"]) } };
  }
  return scrubbed;
}

/**
 * 브라우저와 서버가 함께 쓰는 설정. 세션 녹화(Replay)와 트레이싱은 쓰지 않는다
 * (tracesSampleRate를 두지 않고, 빌드에서 트레이싱 코드를 뺀다). 사용자 IP와 쿠키는 보내지 않는다.
 * 앱은 environment `app`으로 웹과 나눠 본다. 웹은 정하지 않아 Vercel 배포가 넣는 값(vercel-preview, vercel-production)을 쓰고,
 * 앱은 로컬에서 빌드해 정하지 않으면 SDK 기본값 production이 되어 웹과 섞인다.
 */
export const SENTRY_OPTIONS = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: SENTRY_ENABLED,
  ...(isAppBuild && { environment: "app" }),
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeBreadcrumb: keepBreadcrumb,
};
