import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppPlatform, AppVersionPolicy } from "@fumineko/contracts/appVersion";
import type { NativeApp } from "@/platform/appUpdate/nativeApp";
import { VersionPolicyError } from "@/platform/supabase/versionPolicy";
import { renderWithIntl } from "@/test/renderWithIntl";
import { AppUpdateGate } from "./AppUpdateGate";

const reported = vi.hoisted(() => [] as string[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: Error) => reported.push(e.message) }));
vi.mock("@capacitor/app", () => ({ App: {} }));

afterEach(() => {
  cleanup();
  reported.length = 0;
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** 다시 확인하는 간격(1시간). 구현 상수를 다시 쓰지 않고 값으로 둔다 */
const HOUR = 3_600_000;
const STORE = "https://apps.apple.com/app/id123";

function setup({ version = "1.0", native = true, platform = "ios", policy }: { version?: string; native?: boolean; platform?: AppPlatform; policy: () => Promise<AppVersionPolicy> }) {
  let foreground = () => {};
  let clock = 0;
  const app: NativeApp = {
    read: vi.fn(async () => (native ? { platform, version } : null)),
    onForeground: (listener) => {
      foreground = listener;
      return () => {};
    },
  };
  const readPolicy = vi.fn<(p: AppPlatform) => Promise<AppVersionPolicy>>(policy);
  const view = renderWithIntl(<AppUpdateGate deps={{ app, readPolicy, now: () => clock }} />);
  const flush = () => act(async () => {});
  return {
    view,
    readPolicy,
    flush,
    async returnAfter(ms: number) {
      clock += ms;
      foreground();
      await flush();
    },
  };
}

const dialog = () => screen.queryByRole("dialog");

describe("앱 업데이트 안내", () => {
  it("AC-5 앱 버전이 최소 버전보다 낮으면 닫을 수 없는 안내와 App Store 버튼을 띄운다", async () => {
    const { readPolicy, flush } = setup({ version: "1.0", policy: async () => ({ minVersion: "1.1", storeUrl: STORE }) });
    await flush();
    expect(readPolicy).toHaveBeenCalledWith("ios");
    expect(screen.getByRole("dialog", { name: "새 버전이 나왔어요" })).toBeTruthy();
    expect(screen.getByText("업데이트하면 이어서 쓸 수 있어요. 이 기기의 기록은 그대로 있어요.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "App Store에서 업데이트" }).getAttribute("href")).toBe(STORE);
    expect(screen.queryByRole("button")).toBeNull();
    // Esc로 닫히지 않는다
    const cancel = new Event("cancel", { cancelable: true });
    dialog()!.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
  });

  describe("#629 AC-7 Android", () => {
    const PLAY = "https://play.google.com/store/apps/details?id=com.fumineko.app";
    const onAndroid = () => vi.stubGlobal("Capacitor", { getPlatform: () => "android" });

    it("앱 버전이 최소 버전보다 낮으면 Google Play의 앱 쪽으로 가는 버튼을 띄운다", async () => {
      onAndroid();
      const { readPolicy, flush } = setup({ platform: "android", version: "1.0", policy: async () => ({ minVersion: "1.1", storeUrl: PLAY }) });
      await flush();
      expect(readPolicy).toHaveBeenCalledWith("android");
      expect(screen.getByRole("link", { name: "Google Play에서 업데이트" }).getAttribute("href")).toBe(PLAY);
    });

    it("App Store 주소가 오면 버튼 없이 Google Play에서 업데이트하라고 알린다", async () => {
      onAndroid();
      const { flush } = setup({ platform: "android", policy: async () => ({ minVersion: "9", storeUrl: STORE }) });
      await flush();
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.getByText("Google Play에서 후미냥을 업데이트하면 이어서 쓸 수 있어요. 이 기기의 기록은 그대로 있어요.")).toBeTruthy();
    });

    it("최소 버전과 같으면 띄우지 않는다", async () => {
      onAndroid();
      const { flush } = setup({ platform: "android", version: "1.0", policy: async () => ({ minVersion: "1.0", storeUrl: PLAY }) });
      await flush();
      expect(dialog()).toBeNull();
    });
  });

  it("AC-7 안내는 모달 대화상자로 열린다(브라우저가 초점을 안으로 옮기고 아래 화면을 막는다)", async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const { flush } = setup({ policy: async () => ({ minVersion: "2", storeUrl: STORE }) });
    await flush();
    expect(showModal).toHaveBeenCalledOnce();
    expect((dialog() as HTMLDialogElement).open).toBe(true);
    showModal.mockRestore();
  });

  it.each([null, "https://example.com/app", "http://apps.apple.com/app/id1"])("AC-5 스토어 주소가 App Store 주소가 아니면(%j) 버튼 없이 문장만 둔다", async (storeUrl) => {
    const { flush } = setup({ policy: async () => ({ minVersion: "9", storeUrl }) });
    await flush();
    expect(dialog()).not.toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("App Store에서 후미냥을 업데이트하면 이어서 쓸 수 있어요. 이 기기의 기록은 그대로 있어요.")).toBeTruthy();
  });

  it.each(["1.0", "1.0.0", "0.9"])("AC-4 앱 버전이 최소 버전(%s) 이상이면 아무것도 띄우지 않는다", async (minVersion) => {
    const { flush } = setup({ version: "1.0", policy: async () => ({ minVersion, storeUrl: STORE }) });
    await flush();
    expect(dialog()).toBeNull();
  });

  it("AC-4 브라우저에서 연 앱 빌드는 확인하지 않는다", async () => {
    const { readPolicy, flush } = setup({ native: false, policy: async () => ({ minVersion: "9", storeUrl: STORE }) });
    await flush();
    expect(readPolicy).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
  });

  it("AC-4 앞으로 돌아왔을 때 마지막 시도에서 1시간이 지났을 때만 다시 확인한다", async () => {
    let min = "1.0";
    const s = setup({ version: "1.0", policy: async () => ({ minVersion: min, storeUrl: STORE }) });
    await s.flush();
    min = "1.1";
    await s.returnAfter(HOUR - 1);
    expect(s.readPolicy).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    await s.returnAfter(1);
    expect(s.readPolicy).toHaveBeenCalledTimes(2);
    expect(dialog()).not.toBeNull();
  });

  it("AC-6 읽지 못하면 막지 않고, 오프라인이 아닌 실패만 종류를 알린다", async () => {
    for (const kind of ["network", "timeout", "http", "shape"] as const) {
      const { flush } = setup({ policy: async () => Promise.reject(new VersionPolicyError(kind)) });
      await flush();
      expect(dialog()).toBeNull();
      cleanup();
    }
    expect(reported).toEqual(["app update check: timeout", "app update check: http", "app update check: shape"]);
  });

  it("AC-6 최소 버전이 비어 있으면 막지 않고, 이미 뜬 안내도 다음 확인에서 거둔다", async () => {
    let min: string | null = "2";
    const s = setup({ policy: async () => ({ minVersion: min, storeUrl: STORE }) });
    await s.flush();
    expect(dialog()).not.toBeNull();
    min = null;
    await s.returnAfter(HOUR);
    expect(dialog()).toBeNull();
  });

  it("AC-4 기기 시계를 뒤로 돌린 뒤 앞으로 돌아오면 다시 확인한다", async () => {
    const s = setup({ policy: async () => ({ minVersion: "1.0", storeUrl: STORE }) });
    await s.flush();
    await s.returnAfter(-1000);
    expect(s.readPolicy).toHaveBeenCalledTimes(2);
  });

  it("AC-6 최소 버전이 처음부터 비어 있으면 막지 않는다", async () => {
    const { flush } = setup({ policy: async () => ({ minVersion: null, storeUrl: null }) });
    await flush();
    expect(dialog()).toBeNull();
    expect(reported).toEqual([]);
  });

  it("AC-6 안내가 뜬 뒤 다시 확인하다 읽지 못해도 안내를 거두지 않는다", async () => {
    let fail = false;
    const s = setup({ policy: async () => (fail ? Promise.reject(new VersionPolicyError("network")) : { minVersion: "2", storeUrl: STORE }) });
    await s.flush();
    fail = true;
    await s.returnAfter(HOUR);
    expect(s.readPolicy).toHaveBeenCalledTimes(2);
    expect(dialog()).not.toBeNull();
  });
});
