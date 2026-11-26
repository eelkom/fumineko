import { connectErrorReporter, reportError, type ReportableError } from "../reportError";
import { SENTRY_ENABLED } from "./enabled";

type Start = () => Promise<(error: ReportableError) => void>;

const toError = (value: unknown): ReportableError => (value instanceof Error ? value : new Error(String(value)));

/**
 * 브라우저의 오류 수집을 켠다. Sentry SDK는 페이지를 다 받은 뒤(load) 따로 불러와 첫 진입 JS에 싣지 않는다.
 * 그 전에 잡히지 않은 오류는 reportError에 모았다가 Sentry를 붙이면 넘긴다. 꺼져 있으면 아무것도 하지 않는다.
 */
export function startErrorReporting({
  enabled = SENTRY_ENABLED,
  start = () => import("./client").then((m) => m.startSentry()),
  target = window,
}: { enabled?: boolean; start?: Start; target?: Window } = {}): void {
  if (!enabled) return;
  const onError = (event: ErrorEvent) => reportError(toError(event.error ?? event.message));
  const onRejection = (event: PromiseRejectionEvent) => reportError(toError(event.reason));
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);

  const stopListening = () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
  const load = () => {
    start()
      .then((capture) => {
        // 이제 Sentry가 잡히지 않은 오류를 직접 받는다
        stopListening();
        connectErrorReporter(capture);
      })
      .catch((error: unknown) => {
        stopListening();
        console.error("[fumineko] 오류 수집을 불러오지 못함", error);
      });
  };
  if (target.document.readyState === "complete") load();
  else target.addEventListener("load", load, { once: true });
}
