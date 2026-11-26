import { breadcrumbsIntegration, captureException, init } from "@sentry/nextjs";
import type { ReportableError } from "../reportError";
import { SENTRY_OPTIONS } from "./options";

/** 기본 통합에서 뺄 것: 콘솔 기록을 모으는 Console과, 누른 요소와 요청까지 모으는 기본 Breadcrumbs(아래에서 이동만 모으게 다시 넣는다) */
const DROPPED = new Set(["Console", "Breadcrumbs"]);

/** 브라우저에서 Sentry를 켜고 오류를 넘길 함수를 돌려준다. 첫 화면을 그린 뒤 따로 받는 모듈이다 */
export function startSentry(): (error: ReportableError) => void {
  init({
    ...SENTRY_OPTIONS,
    // 화면 이동 말고는 기록을 모으지도 않는다(누른 요소, 콘솔, 요청)
    integrations: (defaults) => [
      ...defaults.filter((integration) => !DROPPED.has(integration.name)),
      breadcrumbsIntegration({ dom: false, fetch: false, xhr: false, sentry: false }),
    ],
  });
  return (error) => {
    // digest가 있으면 서버에서 난 오류다. 서버의 onRequestError가 원래 메시지로 이미 보냈다
    if (error.digest) return;
    captureException(error);
  };
}
