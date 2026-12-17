import { afterEach, describe, expect, it, vi } from "vitest";

const platform = vi.hoisted(() => ({ current: "ios" }));
const plugin = vi.hoisted(() => ({ get: vi.fn(async () => ({ supported: true, name: "AppIconNight" })), set: vi.fn(async () => undefined) }));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => platform.current }, registerPlugin: () => plugin }));

async function bridgeOn(name: string) {
  platform.current = name;
  vi.resetModules();
  return (await import("./appIconBridge")).appIconBridge;
}

afterEach(() => vi.clearAllMocks());

describe("앱 아이콘 입구", () => {
  it.each(["ios", "android"])("#639 AC-1 %s 앱은 네이티브에 묻고 바꾼다", async (name) => {
    const bridge = await bridgeOn(name);
    expect(bridge.available).toBe(true);
    expect(await bridge.current()).toBe("night");
    await bridge.set("basic");
    expect(plugin.set).toHaveBeenCalledWith({ name: null });
  });

  it("#639 AC-1 앱 묶음을 브라우저로 열면 바꿀 수 없고 기본이다", async () => {
    const bridge = await bridgeOn("web");
    expect(bridge.available).toBe(false);
    expect(await bridge.current()).toBe("basic");
    await bridge.set("night");
    expect(plugin.set).not.toHaveBeenCalled();
  });
});
