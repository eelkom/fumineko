"use client";

import dynamic from "next/dynamic";

const Reporter = dynamic(() => import("./VercelReporter"), { ssr: false });

/**
 * 방문 통계. Vercel 운영 배포에서만 붙이고 미리보기, E2E 빌드, 개발 서버에서는 아무것도 하지 않는다.
 * 첫 진입 JS를 줄이려고 별도 청크로, 서버 렌더 없이 받는다
 */
export function VercelAnalytics() {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "production") return null;
  return <Reporter />;
}
