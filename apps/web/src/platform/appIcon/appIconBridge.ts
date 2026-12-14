import { appIconOf, APP_ICONS, type AppIconId } from "@fumineko/contracts";
import { Capacitor, registerPlugin } from "@capacitor/core";

/** 자체 플러그인 `apps/mobile/plugins/appIcon`의 JS 쪽 모양. name은 대체 아이콘 세트 이름이고 null이면 기본 아이콘이다 */
type AppIconPlugin = {
  get(): Promise<{ supported: boolean; name: string | null }>;
  set(options: { name: string | null }): Promise<void>;
};

/** 홈 화면 앱 아이콘의 입구. 웹 빌드는 `appIconBridge.web.ts`(플러그인 없음)를 쓴다 */
export interface AppIconBridge {
  /** 이 기기에서 아이콘을 바꿀 수 있는가. iOS 앱만 true다 */
  readonly available: boolean;
  /** 지금 홈 화면 아이콘. 바꿀 수 없는 기기면 기본이다 */
  current(): Promise<AppIconId>;
  /** 아이콘을 바꾼다. 바꾸면 iOS가 알림을 띄운다. 지금 아이콘과 같으면 네이티브 플러그인이 바꾸지 않아 알림도 없다 */
  set(icon: AppIconId): Promise<void>;
}

const plugin = registerPlugin<AppIconPlugin>("FuminekoAppIcon");
const isIos = Capacitor.getPlatform() === "ios";

/** iOS 앱에서만 바꾼다. 앱 묶음을 브라우저로 열었거나 Android면 기본 아이콘 하나다 */
export const appIconBridge: AppIconBridge = {
  available: isIos,
  async current() {
    if (!isIos) return "basic";
    const { supported, name } = await plugin.get();
    return supported ? appIconOf(name) : "basic";
  },
  async set(icon) {
    if (!isIos) return;
    await plugin.set({ name: APP_ICONS[icon] });
  },
};
