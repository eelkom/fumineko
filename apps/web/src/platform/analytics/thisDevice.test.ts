import { afterEach, describe, expect, it, vi } from "vitest";

const memory = vi.hoisted(() => ({ recall: vi.fn<(key: string) => string | null>(), remember: vi.fn() }));
vi.mock("@/platform/deviceMemory", () => memory);

const load = async (search: string) => {
  window.history.replaceState(null, "", `/ko${search}`);
  vi.resetModules();
  return (await import("./thisDevice")).thisDevice;
};

afterEach(() => {
  memory.recall.mockReset();
  memory.remember.mockReset();
  window.history.replaceState(null, "", "/");
});

describe("이 브라우저의 내 기기 표시", () => {
  it("Vercel 방문 통계 AC-4 랜딩에서 연 ?internal=1도 반영하고 주소에서 뗀다", async () => {
    memory.recall.mockReturnValue(null);
    const device = await load("?internal=1&utm_source=ig");
    expect(memory.remember).toHaveBeenCalledWith("analytics-internal", "1");
    expect(window.location.search).toBe("?utm_source=ig");
    expect(device.isInternal()).toBe(true);
  });

  it("Vercel 방문 통계 AC-4 기기에 기억하지 못해도 PostHog와 Vercel이 같은 표시를 읽는다", async () => {
    memory.recall.mockReturnValue(null);
    const device = await load("?internal=1");
    const { thisDevice } = await import("./thisDevice");
    expect(thisDevice).toBe(device);
    expect(thisDevice.isInternal()).toBe(true);
  });
});
