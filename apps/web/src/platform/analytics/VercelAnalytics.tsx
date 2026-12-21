import { LazyVercelReporter } from "./LazyVercelReporter";

/**
 * 방문 통계. Vercel 운영 배포에서만 붙이고 미리보기, E2E 빌드, 개발 서버에서는 아무것도 하지 않는다.
 * 붙일지는 서버에서 정해 브라우저로 판정 코드를 보내지 않는다
 */
export function VercelAnalytics() {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "production") return null;
  return <LazyVercelReporter />;
}
