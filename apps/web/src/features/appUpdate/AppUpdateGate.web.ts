import type { AppUpdateGate as AppGate } from "./AppUpdateGate";

/** 웹 빌드가 `AppUpdateGate` 자리에 가져오는 빈 모듈. 웹은 늘 최신이라 업데이트 안내가 없고, 앱용 코드를 웹 번들에 싣지 않는다 */
export const AppUpdateGate: (...args: Parameters<typeof AppGate>) => null = () => null;
