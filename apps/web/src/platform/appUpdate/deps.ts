import type { AppPlatform, AppVersionPolicy } from "@fumineko/contracts/appVersion";
import { supabaseConfig } from "@/platform/supabase/config";
import { fetchVersionPolicy } from "@/platform/supabase/versionPolicy";
import { capacitorApp, type NativeApp } from "./nativeApp";

/** 업데이트 확인에 쓰는 바깥 입구. 모듈 상수로 만들어 넘긴다(렌더마다 새로 만들면 확인을 다시 건다) */
export type AppUpdateDeps = {
  app: NativeApp;
  /** 최소 버전을 읽는다. Supabase 설정이 없는 빌드면 null이고 확인하지 않는다 */
  readPolicy: ((platform: AppPlatform) => Promise<AppVersionPolicy>) | null;
  now?: () => number;
};

const config = supabaseConfig();

/** 앱 빌드의 실제 입구: Capacitor 앱 정보와 Supabase 계약 함수 */
export const appUpdateDeps: AppUpdateDeps = {
  app: capacitorApp,
  readPolicy: config ? (platform) => fetchVersionPolicy(config, platform) : null,
};
