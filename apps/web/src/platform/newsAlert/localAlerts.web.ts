import type { LocalAlerts } from "./localAlerts";

export type { AlertPermission, LocalAlert, LocalAlerts } from "./localAlerts";

/** 웹 빌드가 `localAlerts` 자리에 가져오는 모듈. 플러그인을 싣지 않고, 브라우저는 소식 알림을 받지 않는다 */
export const localAlerts: LocalAlerts = {
  permission: async () => "denied",
  request: async () => false,
  replace: async () => undefined,
};
