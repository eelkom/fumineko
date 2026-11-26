"use client";

import { useReportWebVitals } from "next/web-vitals";
import { analytics } from "./index";
import { toVitalEvent, type VitalMetric } from "./vitals";

/**
 * 이미 남긴 지표(이름과 탐색). 레이아웃이 다시 붙거나 개발 모드에서 효과가 두 번 돌면
 * web-vitals가 같은 탐색의 지표를 다시 알리므로 걸러 낸다.
 */
const reported = new Set<string>();

// 함수가 바뀌면 다시 보고하므로 모듈 수준에 둔다
const report = (metric: VitalMetric & { navigationId?: string | number }) => {
  const key = `${metric.name}:${metric.navigationId ?? ""}`;
  if (reported.has(key)) return;
  const pathname = metric.navigationURL ? new URL(metric.navigationURL, location.href).pathname : location.pathname;
  const event = toVitalEvent(metric, pathname);
  if (!event) return;
  reported.add(key);
  analytics.track("web_vital", event);
};

/** 웹 앱 화면의 LCP와 INP를 분석 입구로 넘긴다. 그리는 것은 없다 */
export default function WebVitalsReporter() {
  useReportWebVitals(report);
  return null;
}
