import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { NEWS_ALERT_COUNT } from "@fumineko/domain";

/** 기기가 이 앱의 알림을 허용했는가. prompt는 아직 묻지 않았다 */
export type AlertPermission = "granted" | "denied" | "prompt";

/** 기기에 예약하는 알림 한 통. 제목만 있고 본문은 없다 */
export type LocalAlert = { at: Date; title: string };

/** 기기 안 알림의 입구. 웹 빌드는 `localAlerts.web.ts`(플러그인 없음)를 쓴다 */
export interface LocalAlerts {
  permission(): Promise<AlertPermission>;
  /** 기기의 알림 허용 창을 띄운다. 이미 답했으면 창 없이 그 답을 돌려준다 */
  request(): Promise<boolean>;
  /** 이 앱이 건 소식 알림을 모두 지우고 주어진 것으로 다시 건다. 빈 목록이면 지우기만 한다 */
  replace(alerts: readonly LocalAlert[]): Promise<void>;
}

/** 소식 알림이 쓰는 알림 번호. 한 번에 거는 수만큼 이어 쓴다 */
const FIRST_ID = 9301;
const SLOTS = NEWS_ALERT_COUNT;
const ids = Array.from({ length: SLOTS }, (_, i) => ({ id: FIRST_ID + i }));

const toPermission = (state: string): AlertPermission => (state === "granted" ? "granted" : state === "denied" ? "denied" : "prompt");
/** 앱 묶음을 브라우저로 열었으면 기기 알림이 없다 */
const native = () => Capacitor.isNativePlatform();

/** Capacitor Local Notifications로 기기에 직접 예약한다. 서버와 푸시 키를 쓰지 않는다 */
export const localAlerts: LocalAlerts = {
  async permission() {
    if (!native()) return "denied";
    return toPermission((await LocalNotifications.checkPermissions()).display);
  },
  async request() {
    if (!native()) return false;
    return (await LocalNotifications.requestPermissions()).display === "granted";
  },
  async replace(alerts) {
    if (!native()) return;
    await LocalNotifications.cancel({ notifications: ids });
    if (alerts.length === 0) return;
    await LocalNotifications.schedule({
      notifications: alerts.slice(0, SLOTS).map((a, i) => ({ id: FIRST_ID + i, title: a.title, body: "", schedule: { at: a.at, allowWhileIdle: true } })),
    });
  },
};
