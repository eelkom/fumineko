import { afterEach, describe, expect, it, vi } from "vitest";
import { tapHaptic } from "./haptics";

const native = vi.hoisted(() => ({ current: true }));
const impact = vi.hoisted(() => vi.fn<(options: { style: string }) => Promise<void>>());
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.current } }));
vi.mock("@capacitor/haptics", () => ({ Haptics: { impact }, ImpactStyle: { Light: "LIGHT" } }));

afterEach(() => {
  impact.mockReset();
  native.current = true;
});

describe("탭 햅틱", () => {
  it("AC-1 앱에서는 가벼운 충격 햅틱을 한 번 울린다", () => {
    impact.mockResolvedValue(undefined);
    tapHaptic();
    expect(impact).toHaveBeenCalledExactlyOnceWith({ style: "LIGHT" });
  });

  it("AC-3 앱 묶음을 브라우저로 열면 울리지 않는다", () => {
    native.current = false;
    tapHaptic();
    expect(impact).not.toHaveBeenCalled();
  });

  it("AC-4 플러그인이 거절하거나 던져도 밖으로 던지지 않는다", async () => {
    impact.mockRejectedValueOnce(new Error("unavailable"));
    expect(() => tapHaptic()).not.toThrow();
    impact.mockImplementationOnce(() => {
      throw new Error("not implemented");
    });
    expect(() => tapHaptic()).not.toThrow();
    await Promise.resolve();
  });
});
