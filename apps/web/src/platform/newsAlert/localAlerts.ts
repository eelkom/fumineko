import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { NEWS_ALERT_COUNT } from "@fumineko/domain";
import { ColorPrimary } from "@fumineko/tokens";
import { onAndroidApp } from "@/platform/shell";

/** 기기가 이 앱의 알림을 허용했는가. prompt는 아직 묻지 않았다 */
export type AlertPermission = "granted" | "denied" | "prompt";

/** 기기에 예약하는 알림 한 통. 제목만 있고 본문은 없다 */
export type LocalAlert = { at: Date; title: string };

/** 기기 안 알림의 입구. 웹 빌드는 `localAlerts.web.ts`(플러그인 없음)를 쓴다 */
export interface LocalAlerts {
  permission(): Promise<AlertPermission>;
  /** 기기의 알림 허용 창을 띄운다. 이미 답했으면 창 없이 그 답을 돌려준다 */
  request(): Promise<boolean>;
  /**
   * 이 앱이 건 소식 알림을 모두 지우고 주어진 것으로 다시 건다. 빈 목록이면 지우기만 한다.
   * channelName은 Android 알림 설정에 보이는 채널 이름이고, 걸 때마다 지금 언어로 고친다
   */
  replace(alerts: readonly LocalAlert[], channelName: string): Promise<void>;
}

/** 소식 알림이 쓰는 알림 번호. 한 번에 거는 수만큼 이어 쓴다 */
const FIRST_ID = 9301;
const SLOTS = NEWS_ALERT_COUNT;
const ids = Array.from({ length: SLOTS }, (_, i) => ({ id: FIRST_ID + i }));

/** Android 채널. 플러그인의 기본 채널은 이름이 영어이고 소리를 알람 음량으로 내서 쓰지 않는다. 소리를 정하지 않아 휴대폰의 알림 음량을 따르고, 소리와 중요도는 만든 뒤 앱이 바꾸지 못한다 */
const ANDROID_CHANNEL_ID = "fumi-news";
/**
 * 채널을 지금 언어 이름으로 고치고, Android에서 알림마다 줄 값을 돌려준다. 같은 id로 다시 만들면 이름만 바뀐다.
 * 정확한 알람은 이미 쓸 수 있을 때만 쓴다. Android 12부터는 허락이 없는데 켜면 걸 때 "알람 및 리마인더" 설정 화면이 열리고,
 * 11 이하는 허락이 필요 없는데 끄면 시스템이 몇 시간씩 늦출 수 있다. 아이콘은 Android 프로젝트의 res/drawable에 있다
 */
async function androidOptions(channelName: string) {
  await LocalNotifications.createChannel({ id: ANDROID_CHANNEL_ID, name: channelName, importance: 3, vibration: true });
  const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
  return { channelId: ANDROID_CHANNEL_ID, isExactNotification: exact_alarm === "granted", smallIcon: "ic_stat_fumi", iconColor: ColorPrimary };
}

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
  async replace(alerts, channelName) {
    if (!native()) return;
    await LocalNotifications.cancel({ notifications: ids });
    if (alerts.length === 0) return;
    const platformOptions = onAndroidApp() ? await androidOptions(channelName) : {};
    await LocalNotifications.schedule({
      notifications: alerts.slice(0, SLOTS).map((a, i) => ({ id: FIRST_ID + i, title: a.title, body: "", schedule: { at: a.at, allowWhileIdle: true }, ...platformOptions })),
    });
  },
};
