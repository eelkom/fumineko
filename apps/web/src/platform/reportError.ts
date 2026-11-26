export type ReportableError = Error & { digest?: string };
type Capture = (error: ReportableError) => void;

/** 오류 수집 서비스를 붙이기 전에 모아 둘 오류 수. 넘치면 오래된 것부터 버린다 */
const MAX_PENDING = 20;

/** 서버에서 그릴 때는 모으지 않는다(모듈 상태가 요청 사이에 공유되고, 서버 오류는 onRequestError가 보낸다) */
export function createErrorReporter({ isBrowser = () => typeof window !== "undefined" }: { isBrowser?: () => boolean } = {}) {
  let capture: Capture | null = null;
  const pending: ReportableError[] = [];
  return {
    /**
     * 오류 보고의 단일 입구. 화면은 이 함수만 부르므로 서비스가 바뀌어도 화면 코드는 그대로다.
     * Error 전체(메시지, stack, cause)가 오류 수집으로 가므로 메시지와 cause에 기록 본문과 캐릭터 이름을 넣지 않는다.
     */
    reportError(error: ReportableError): void {
      console.error("[nobinobi]", error.message, error.digest ?? "");
      if (capture) return capture(error);
      if (!isBrowser()) return;
      pending.push(error);
      if (pending.length > MAX_PENDING) pending.shift();
    },
    /** 오류 수집 서비스(Sentry)를 불러온 뒤 한 번 부른다. 그동안 모은 오류를 먼저 넘긴다 */
    connect(next: Capture): void {
      capture = next;
      for (const error of pending.splice(0)) next(error);
    },
  };
}

const reporter = createErrorReporter();
export const reportError = reporter.reportError;
export const connectErrorReporter = reporter.connect;
