"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { hasGpcOptOut } from "./gpc";
import { thisDevice } from "./thisDevice";
import { toReportableEvent } from "./vercelEvent";

const gate = { isInternal: () => thisDevice.isInternal(), hasGpc: () => hasGpcOptOut() };

const beforeSend = (event: BeforeSendEvent) => toReportableEvent(event, gate);

/** 공개 화면 전체의 방문을 Vercel Web Analytics로 보낸다. 운영 배포에서만 붙는다(VercelAnalytics) */
export default function VercelReporter() {
  return <Analytics beforeSend={beforeSend} />;
}
