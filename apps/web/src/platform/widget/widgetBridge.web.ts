import type { WidgetBridge } from "./widgetBridge";

export type { WidgetBridge } from "./widgetBridge";

/** 웹 빌드가 `widgetBridge` 자리에 가져오는 모듈. 플러그인을 싣지 않고, 브라우저에는 홈 화면 위젯이 없다 */
export const widgetBridge: WidgetBridge = {
  save: async () => undefined,
};
