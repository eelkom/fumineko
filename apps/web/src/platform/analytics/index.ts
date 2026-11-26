import { createTracker, type Sink } from "@nobinobi/analytics";

/** 개발 중에는 콘솔에만 남긴다 */
const devConsole: Sink = ({ name, props }) => console.debug("[analytics]", name, props);

const isDevBrowser = () => typeof window !== "undefined" && process.env.NODE_ENV === "development";

/** 지금 보낼 곳. 개발 환경의 브라우저 콘솔뿐이고, 그 밖(배포, 서버에서 그릴 때)에는 아무 데도 보내지 않는다 */
const currentSink = (): Sink | null => (isDevBrowser() ? devConsole : null);

/** 브라우저가 GPC(추적 거부) 신호를 보내는가 */
export const hasGpcOptOut = (nav: (Navigator & { globalPrivacyControl?: boolean }) | undefined = globalThis.navigator): boolean =>
  nav?.globalPrivacyControl === true;

/**
 * 분석의 단일 입구. 이벤트와 속성은 `@nobinobi/analytics`의 표가 정하고, 표와 맞지 않으면 버린다.
 * 화면과 스토어는 이 track만 부른다.
 */
export const analytics = createTracker({
  sink: currentSink,
  isEnabled: () => !hasGpcOptOut(),
  onInvalid: (name) => {
    if (process.env.NODE_ENV === "development") console.warn("[analytics] 표와 맞지 않아 버림:", name);
  },
  onError: (error) => console.error("[analytics]", error),
});
