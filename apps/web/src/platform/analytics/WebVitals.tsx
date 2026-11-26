"use client";

import dynamic from "next/dynamic";

/**
 * 체감 성능 수집은 첫 화면을 그린 뒤 따로 받는다(첫 진입 JS 예산을 아낀다).
 * web-vitals는 지난 성능 항목까지 읽어 늦게 붙어도 LCP와 INP를 놓치지 않는다.
 */
export const WebVitals = dynamic(() => import("./WebVitalsReporter"), { ssr: false });
