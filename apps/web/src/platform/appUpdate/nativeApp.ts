import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import type { AppPlatform } from "@fumineko/contracts/appVersion";

export type NativeApp = {
  /** 스토어에서 받은 앱의 플랫폼과 버전(iOS는 CFBundleShortVersionString, Xcode의 MARKETING_VERSION). 브라우저에서 열었으면 null */
  read(): Promise<{ platform: AppPlatform; version: string } | null>;
  /** 앱이 앞으로 돌아올 때마다 부른다. 돌려준 함수로 그만 듣는다 */
  onForeground(listener: () => void): () => void;
};

/** Capacitor App 플러그인으로 네이티브 앱 정보를 읽는다. 앱 버전은 이 값 하나만 믿고 웹 빌드에 따로 적지 않는다 */
export const capacitorApp: NativeApp = {
  async read() {
    const platform = Capacitor.getPlatform();
    if (platform !== "ios" && platform !== "android") return null;
    const { version } = await App.getInfo();
    return { platform, version };
  },
  onForeground(listener) {
    const handle = App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) listener();
    });
    return () => void handle.then((h) => h.remove());
  },
};
