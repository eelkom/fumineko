import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { localAlerts } from "./localAlerts";

const plugin = vi.hoisted(() => ({ cancel: vi.fn(async () => undefined), createChannel: vi.fn(async () => undefined), checkExactNotificationSetting: vi.fn(async () => ({ exact_alarm: "denied" })), schedule: vi.fn(async () => undefined) }));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: plugin }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));

const at = new Date(2026, 11, 16, 20);
const runOn = (platform: "ios" | "android") => vi.stubGlobal("Capacitor", { isNativePlatform: () => true, getPlatform: () => platform });

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("#629 기기에 거는 소식 알림", () => {
  it("AC-1 AC-3 AC-4 Android는 정확한 알람 없이, 지금 언어 이름의 전용 채널과 후미 아이콘으로 건다", async () => {
    runOn("android");
    await localAlerts.replace([{ at, title: "Fumi left you an envelope" }], "News from Fumi");
    expect(plugin.createChannel).toHaveBeenCalledWith({ id: "fumi-news", name: "News from Fumi", importance: 3, vibration: true });
    expect(plugin.schedule).toHaveBeenCalledWith({
      notifications: [
        {
          id: 9301,
          title: "Fumi left you an envelope",
          body: "",
          schedule: { at, allowWhileIdle: true },
          channelId: "fumi-news",
          isExactNotification: false,
          smallIcon: "ic_stat_fumi",
          iconColor: "#3a1d0e",
        },
      ],
    });
    expect(plugin.createChannel.mock.invocationCallOrder[0]).toBeLessThan(plugin.schedule.mock.invocationCallOrder[0]!);
  });

  it("AC-2 정확한 알람에 허락이 필요 없는 기기(Android 11 이하)에는 정확히 건다", async () => {
    runOn("android");
    plugin.checkExactNotificationSetting.mockResolvedValueOnce({ exact_alarm: "granted" });
    await localAlerts.replace([{ at, title: "t" }], "c");
    expect(plugin.schedule).toHaveBeenCalledWith({ notifications: [expect.objectContaining({ isExactNotification: true })] });
  });

  it("AC-9 iOS는 채널 없이 제목과 시각만 건다", async () => {
    runOn("ios");
    await localAlerts.replace([{ at, title: "후미가 봉투를 두고 갔어" }], "후미의 소식");
    expect(plugin.createChannel).not.toHaveBeenCalled();
    expect(plugin.schedule).toHaveBeenCalledWith({ notifications: [{ id: 9301, title: "후미가 봉투를 두고 갔어", body: "", schedule: { at, allowWhileIdle: true } }] });
  });

  it("걸 것이 없으면 지우기만 한다", async () => {
    runOn("android");
    await localAlerts.replace([], "후미의 소식");
    expect(plugin.cancel).toHaveBeenCalledOnce();
    expect(plugin.createChannel).not.toHaveBeenCalled();
    expect(plugin.schedule).not.toHaveBeenCalled();
  });
});
