/**
 * PostHog SDK와 설정. 첫 진입 JS에 싣지 않도록 posthogSink.ts가 첫 이벤트에서 이 모듈째 불러온다.
 */
import posthog, { type CaptureResult, type PostHogConfig } from "posthog-js/dist/module.slim.no-external";
import { isAppBuild } from "../buildTarget";
import { hideNoteId } from "./notePath";

/** 다른 사이트에서 온 주소(유입 경로)를 담는 속성 */
const isReferrerKey = (key: string) => /referr/i.test(key);

/**
 * SDK가 주소에서 읽어 싣는 광고 클릭 식별자와, 들어온 검색 엔진 주소에서 읽는 검색어(ph_keyword).
 * posthog-js 1.455의 목록이다. SDK를 올리면 목록이 늘었는지 다시 본다
 */
const RAW_CAMPAIGN_KEYS = new Set([
  "ph_keyword",
  "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "fbclid", "msclkid", "twclid", "li_fat_id", "igshid", "ttclid",
  "rdt_cid", "epik", "qclid", "sccid", "irclid", "_kx", "gad_source", "mc_cid", "oppref", "bfcid",
]);

/**
 * 주소의 캠페인 값(utm_*, 광고 클릭 식별자, 검색어) 원문을 담는 속성인가. SDK는 처음 값($initial_)과 세션 첫 값($session_entry_)으로도 싣는다.
 * 채널과 소재는 고정 목록으로 접은 값(channel, creative, first_*)으로만 보낸다
 */
export function isCampaignKey(key: string): boolean {
  const bare = key.replace(/^\$(initial|session_entry)_/, "").toLowerCase();
  return bare.startsWith("utm_") || RAW_CAMPAIGN_KEYS.has(bare);
}

/**
 * 주소에서 검색어와 해시를 떼고 쪽지 번호를 접는다. 유입 경로는 사이트 이름(origin)만 남긴다.
 * SDK가 따로 싣는 경로($pathname, $initial_pathname 등)도 쪽지 번호를 접는다. 주소도 경로도 아니면 그대로
 */
export function stripUrl(key: string, value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (value.startsWith("/")) return hideNoteId(value.split(/[?#]/)[0] ?? value);
  if (!/^https?:\/\//i.test(value)) return value;
  try {
    const url = new URL(value);
    return isReferrerKey(key) ? url.origin : url.origin + hideNoteId(url.pathname);
  } catch {
    return value;
  }
}

const stripAll = (props: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(props)
      .filter(([key]) => !isCampaignKey(key))
      .map(([key, value]) => [key, stripUrl(key, value)]),
  );

/** SDK가 스스로 남기는 속도 제한 경고. 문장 안에 지금 주소를 넣으므로 보내지 않는다 */
const SDK_WARNING_EVENT = "$$client_ingestion_warning";

/** SDK가 스스로 붙이는 주소 속성(현재 주소, 경로, 유입 경로)에서 검색어, 해시, 다른 사이트의 경로, 쪽지 번호를 떼고, 캠페인 값 원문은 뺀다 */
export function scrubCapture(result: CaptureResult | null): CaptureResult | null {
  if (!result || result.event === SDK_WARNING_EVENT) return null;
  const scrubbed: CaptureResult = { ...result, properties: stripAll(result.properties) };
  if (result.$set) scrubbed.$set = stripAll(result.$set);
  if (result.$set_once) scrubbed.$set_once = stripAll(result.$set_once);
  return scrubbed;
}

/**
 * 표에 있는 이벤트만 보낸다. 화면을 스스로 모으는 기능(자동 수집, 세션 녹화, 히트맵, 데드 클릭, 성능, 예외, 설문)과
 * 주소의 캠페인 값 수집은 모두 끈다.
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
  save_campaign_params: false,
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
  // 웹(preview, production)과 앱이 한 프로젝트를 쓰므로 모든 이벤트에 배포 환경을 붙여 나눠 본다
  posthog.register({ deploy_env: isAppBuild ? "app" : (process.env.NEXT_PUBLIC_VERCEL_ENV ?? "unknown") });
  return posthog;
}
