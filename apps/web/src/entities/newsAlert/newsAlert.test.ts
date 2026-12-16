import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceMemoryKey } from "@/platform/deviceMemory";
import { readNewsAlertAnswer, rescheduleNewsAlerts, setNewsAlert, NEWS_OPENED_KEY } from "./newsAlert";

const alerts = vi.hoisted(() => ({
  permission: vi.fn<() => Promise<"granted" | "denied" | "prompt">>(),
  request: vi.fn<() => Promise<boolean>>(),
  replace: vi.fn<(alerts: readonly { at: Date; title: string }[], channelName: string) => Promise<void>>(),
}));
vi.mock("@/platform/newsAlert/localAlerts", () => ({ localAlerts: alerts }));

const answer = (raw: string) => localStorage.setItem(deviceMemoryKey("news-alert"), raw);
const scheduled = () => alerts.replace.mock.calls.at(-1)![0];

beforeEach(() => {
  alerts.permission.mockResolvedValue("granted");
  alerts.request.mockResolvedValue(true);
  alerts.replace.mockResolvedValue(undefined);
});
afterEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

describe("소식 알림 답", () => {
  it("AC-2 켜면 기기 허용을 묻고, 허용이면 켜짐을 답한 날과 함께 남긴다", async () => {
    expect(await setNewsAlert(true, "2026-12-07")).toBe(true);
    expect(alerts.request).toHaveBeenCalledOnce();
    expect(readNewsAlertAnswer()).toEqual({ value: "on", on: "2026-12-07" });
  });

  it("AC-2 허용받지 못하면 꺼짐으로 남는다", async () => {
    alerts.request.mockResolvedValue(false);
    expect(await setNewsAlert(true, "2026-12-07")).toBe(false);
    expect(readNewsAlertAnswer()).toEqual({ value: "off", on: "2026-12-07" });
  });

  it("AC-2 괜찮아요(끄기)는 허용을 묻지 않고 꺼짐으로 남는다", async () => {
    await setNewsAlert(false, "2026-12-07");
    expect(alerts.request).not.toHaveBeenCalled();
    expect(readNewsAlertAnswer()).toEqual({ value: "off", on: "2026-12-07" });
  });

  it("답하지 않았거나 알 수 없는 값이면 답이 없다", () => {
    expect(readNewsAlertAnswer()).toBeNull();
    answer("maybe|2026-12-07");
    expect(readNewsAlertAnswer()).toBeNull();
  });
});

describe("소식 알림 다시 걸기", () => {
  const evening = new Date(2026, 11, 7, 19, 30);

  it("AC-3 켜짐이고 허용됐으면 오늘부터 일곱 통을 저녁 8시에 제목만으로 건다", async () => {
    answer("on|2026-12-01");
    await rescheduleNewsAlerts({ newsOn: true, title: "후미가 봉투를 두고 갔어", channelName: "후미의 소식", now: evening });
    expect(scheduled().map((a) => [a.at.getFullYear(), a.at.getMonth() + 1, a.at.getDate(), a.at.getHours(), a.at.getMinutes()])).toEqual([
      [2026, 12, 7, 20, 0],
      [2026, 12, 8, 20, 0],
      [2026, 12, 10, 20, 0],
      [2026, 12, 13, 20, 0],
      [2026, 12, 18, 20, 0],
      [2026, 12, 26, 20, 0],
      [2027, 1, 8, 20, 0],
    ]);
    expect(new Set(scheduled().map((a) => a.title))).toEqual(new Set(["후미가 봉투를 두고 갔어"]));
  });

  it("AC-3 오늘 소식을 열었으면 내일부터 건다", async () => {
    answer("on|2026-12-01");
    localStorage.setItem(deviceMemoryKey(NEWS_OPENED_KEY), "2026-12-07");
    await rescheduleNewsAlerts({ newsOn: true, title: "t", channelName: "후미의 소식", now: evening });
    expect(scheduled()[0]!.at.getDate()).toBe(8);
  });

  it.each([
    ["답하지 않음", null, true, "granted"],
    ["꺼짐", "off|2026-12-01", true, "granted"],
    ["소식 받기 끔", "on|2026-12-01", false, "granted"],
    ["기기가 허용하지 않음", "on|2026-12-01", true, "denied"],
  ] as const)("AC-4 %s이면 건 알림을 지우기만 한다", async (_, raw, newsOn, permission) => {
    if (raw) answer(raw);
    alerts.permission.mockResolvedValue(permission);
    await rescheduleNewsAlerts({ newsOn, title: "t", channelName: "후미의 소식", now: evening });
    expect(alerts.replace).toHaveBeenCalledExactlyOnceWith([], "후미의 소식");
  });

  it("AC-4 다시 걸기가 겹치면 차례로 해, 나중에 부른 쪽의 상태로 끝난다", async () => {
    answer("on|2026-12-01");
    let grant!: (value: "granted") => void;
    alerts.permission.mockImplementationOnce(() => new Promise((resolve) => (grant = resolve)));
    const first = rescheduleNewsAlerts({ newsOn: true, title: "t", channelName: "후미의 소식", now: evening });
    const second = rescheduleNewsAlerts({ newsOn: false, title: "t", channelName: "후미의 소식", now: evening });
    await vi.waitFor(() => expect(alerts.permission).toHaveBeenCalledOnce());
    grant("granted");
    await Promise.all([first, second]);
    expect(alerts.replace.mock.calls.map(([list]) => list.length)).toEqual([7, 0]);
  });

  it("기기 예약이 실패하면 그 실패를 돌려주고, 다음 다시 걸기는 그대로 한다", async () => {
    answer("on|2026-12-01");
    alerts.replace.mockRejectedValueOnce(new Error("schedule failed"));
    await expect(rescheduleNewsAlerts({ newsOn: true, title: "t", channelName: "후미의 소식", now: evening })).rejects.toThrow("schedule failed");
    await rescheduleNewsAlerts({ newsOn: false, title: "t", channelName: "후미의 소식", now: evening });
    expect(alerts.replace).toHaveBeenLastCalledWith([], "후미의 소식");
  });

  it("허용 창이 실패하면 답을 남기지 않는다", async () => {
    alerts.request.mockRejectedValue(new Error("request failed"));
    await expect(setNewsAlert(true, "2026-12-07")).rejects.toThrow("request failed");
    expect(readNewsAlertAnswer()).toBeNull();
  });
});
