import { Capacitor, registerPlugin } from "@capacitor/core";

/** 자체 플러그인 `apps/mobile/plugins/widget`의 JS 쪽 모양. 네이티브는 App Group 폴더에 쓰고 위젯을 다시 그리게 한다 */
type WidgetPlugin = {
  /** json을 App Group 공유 폴더의 위젯 자료 파일로 쓰고 `WidgetCenter.reloadAllTimelines()`를 부른다 */
  save(options: { json: string }): Promise<void>;
};

/** 홈 화면 위젯의 입구. 웹 빌드는 `widgetBridge.web.ts`(플러그인 없음)를 쓴다 */
export interface WidgetBridge {
  /** 위젯 자료 한 벌을 넘기고 위젯을 곧바로 다시 그리게 한다. 위젯이 없는 기기에서는 아무것도 하지 않는다 */
  save(json: string): Promise<void>;
}

const plugin = registerPlugin<WidgetPlugin>("FuminekoWidget");

/** iOS 앱에서만 넘긴다. 앱 묶음을 브라우저로 열었거나 Android면 위젯이 없다 */
export const widgetBridge: WidgetBridge = {
  async save(json) {
    if (Capacitor.getPlatform() !== "ios") return;
    await plugin.save({ json });
  },
};
