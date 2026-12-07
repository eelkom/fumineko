import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceMemoryKey } from "@/platform/deviceMemory";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { SettingsScreen } from "./SettingsScreen";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/settings" }));
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
const request = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/platform/newsAlert/localAlerts", () => ({ localAlerts: { request, permission: async () => "granted", replace: async () => undefined } }));

const HINT = "저녁 8시에 소식이 왔다고 알려 줘요.";
const DENIED = "기기 설정에서 후미냥 알림을 허용하면 받을 수 있어요.";

function renderSettings() {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(createMemoryRepository(), clockAt(new Date(2026, 10, 24, 9)))}>
      <SettingsScreen />
    </AppStoreProvider>,
  );
}
const alertSwitch = async () => within(await screen.findByRole("region", { name: "알림" })).queryByRole("switch", { name: "소식 알림" });

beforeEach(() => {
  request.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("앱 설정의 소식 알림", () => {
  it("AC-6 답하지 않았으면 꺼져 있고, 켜면 기기 허용을 묻고 켜짐으로 남는다", async () => {
    renderSettings();
    const row = (await alertSwitch())!;
    expect(row.getAttribute("aria-checked")).toBe("false");
    expect(row.textContent).toContain(HINT);
    await userEvent.click(row);
    expect(request).toHaveBeenCalledOnce();
    await waitFor(() => expect(row.getAttribute("aria-checked")).toBe("true"));
    expect(localStorage.getItem(deviceMemoryKey("news-alert"))).toBe("on|2026-11-24");
  });

  it("AC-6 기기가 허용하지 않으면 꺼진 채 기기 설정에서 허용하라고 알린다", async () => {
    request.mockResolvedValue(false);
    renderSettings();
    const row = (await alertSwitch())!;
    await userEvent.click(row);
    await waitFor(() => expect(row.textContent).toContain(DENIED));
    expect(row.getAttribute("aria-checked")).toBe("false");
  });

  it("AC-6 켜져 있을 때 끄면 허용을 묻지 않고 꺼진다", async () => {
    localStorage.setItem(deviceMemoryKey("news-alert"), "on|2026-11-20");
    renderSettings();
    const row = (await alertSwitch())!;
    expect(row.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(row);
    await waitFor(() => expect(row.getAttribute("aria-checked")).toBe("false"));
    expect(request).not.toHaveBeenCalled();
  });

  it("AC-6 후미의 소식 받기를 끄면 소식 알림 스위치가 숨는다", async () => {
    renderSettings();
    expect(await alertSwitch()).toBeTruthy();
    await userEvent.click(await screen.findByRole("switch", { name: "후미의 소식 받기" }));
    await waitFor(async () => expect(await alertSwitch()).toBeNull());
  });
});
