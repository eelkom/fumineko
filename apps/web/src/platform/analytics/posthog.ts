/**
 * PostHog SDK와 설정. 첫 진입 JS에 싣지 않도록 posthogSink.ts가 첫 이벤트에서 이 모듈째 불러온다.
 */
import posthog, { type CaptureResult, type PostHogConfig } from "posthog-js/dist/module.slim.no-external";

/** 다른 사이트에서 온 주소(유입 경로)를 담는 속성 */
const isReferrerKey = (key: string) => /referr/i.test(key);

/** 주소에서 검색어와 해시를 뗀다. 유입 경로는 사이트 이름(origin)만 남긴다. 주소가 아니면 그대로 */
export function stripUrl(key: string, value: unknown): unknown {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return value;
  try {
    const url = new URL(value);
    return isReferrerKey(key) ? url.origin : url.origin + url.pathname;
  } catch {
    return value;
  }
}

const stripAll = (props: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(props).map(([key, value]) => [key, stripUrl(key, value)]));

/** SDK가 스스로 붙이는 주소 속성(현재 주소, 유입 경로)에서 검색어, 해시, 다른 사이트의 경로를 뗀다 */
export function scrubCapture(result: CaptureResult | null): CaptureResult | null {
  if (!result) return result;
  const scrubbed: CaptureResult = { ...result, properties: stripAll(result.properties) };
  if (result.$set) scrubbed.$set = stripAll(result.$set);
  if (result.$set_once) scrubbed.$set_once = stripAll(result.$set_once);
  return scrubbed;
}

/**
 * 표에 있는 이벤트만 보낸다. 화면을 스스로 모으는 기능(자동 수집, 세션 녹화, 히트맵, 데드 클릭, 성능, 예외, 설문)은 모두 끈다.
 * 익명 기기 식별자는 localStorage에만 남겨 다시 오면 같은 사람으로 세고, 쿠키는 쓰지 않는다. 사람 프로필은 로그인해서
 * 계정의 익명 분석 식별자로 이은 사람에게만 생긴다. 원격 설정과 외부 스크립트는 받지 않는다.
 */
export const POSTHOG_OPTIONS = {
  autocapture: false,
  rageclick: false,
  capture_pageview: false,
  capture_pageleave: false,
  capture_dead_clicks: false,
  capture_heatmaps: false,
  enable_heatmaps: false,
  capture_performance: false,
  capture_exceptions: false,
  disable_session_recording: true,
  disable_surveys: true,
  disable_product_tours: true,
  disable_conversations: true,
  disable_web_experiments: true,
  advanced_disable_flags: true,
  disable_external_dependency_loading: true,
  persistence: "localStorage",
  person_profiles: "identified_only",
  mask_personal_data_properties: true,
  before_send: scrubCapture,
} as const satisfies Partial<PostHogConfig>;

/** localStorage에 쓰고 지울 수 있는가 */
export function canUseLocalStorage(): boolean {
  try {
    const probe = "__fumineko_probe__";
    localStorage.setItem(probe, probe);
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** PostHog를 켜고 이벤트를 넘길 곳을 돌려준다. 첫 이벤트를 남길 때에야 따로 받는 모듈이다(posthogSink.ts) */
export function startPostHog(key: string, host: string): Pick<typeof posthog, "capture" | "identify" | "reset"> {
  // localStorage를 쓸 수 없으면 SDK가 쿠키로 내려가므로, 그때는 기기에 남기지 않는다(그 방문만 센다)
  posthog.init(key, { ...POSTHOG_OPTIONS, ...(canUseLocalStorage() ? {} : { persistence: "memory" as const }), api_host: host });
  // preview와 production이 한 프로젝트를 쓰므로 모든 이벤트에 배포 환경을 붙여 나눠 본다
  posthog.register({ deploy_env: process.env.NEXT_PUBLIC_VERCEL_ENV ?? "unknown" });
  return posthog;
}
