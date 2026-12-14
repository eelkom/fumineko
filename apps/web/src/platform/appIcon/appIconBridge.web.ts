import type { AppIconBridge } from "./appIconBridge";

export type { AppIconBridge } from "./appIconBridge";

/** 웹 빌드가 `appIconBridge` 자리에 가져오는 모듈. 플러그인을 싣지 않고, 브라우저에는 바꿀 앱 아이콘이 없다 */
export const appIconBridge: AppIconBridge = {
  available: false,
  current: async () => "basic",
  set: async () => undefined,
};
