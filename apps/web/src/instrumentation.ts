import { captureRequestError } from "@sentry/nextjs";

/** 서버(Node.js, Edge)가 뜰 때 오류 수집을 켠다. 설정은 브라우저와 같은 src/platform/sentry/options.ts */
export async function register() {
  await import("@/platform/sentry/server");
}

/** 서버에서 그리다 난 오류(서버 컴포넌트, 라우트 핸들러, proxy)를 보낸다 */
export const onRequestError = captureRequestError;
