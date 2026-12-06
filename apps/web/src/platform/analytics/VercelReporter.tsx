"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { isAnalyticsAllowed } from "./consent";
import { toReportableEvent } from "./vercelEvent";

const beforeSend = (event: BeforeSendEvent) => toReportableEvent(event, isAnalyticsAllowed);

/** 공개 화면 전체의 방문을 Vercel Web Analytics로 보낸다. 운영 배포에서만 붙는다(VercelAnalytics) */
export default function VercelReporter() {
  return <Analytics beforeSend={beforeSend} />;
}
