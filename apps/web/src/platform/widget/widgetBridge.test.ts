import { afterEach, describe, expect, it, vi } from "vitest";
import { widgetBridge } from "./widgetBridge";

const platform = vi.hoisted(() => ({ current: "ios" }));
const save = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => platform.current }, registerPlugin: () => ({ save }) }));

afterEach(() => save.mockClear());

describe("위젯 입구", () => {
  it.each(["ios", "android"])("AC-4 %s 앱은 위젯 자료를 네이티브에 넘긴다", async (name) => {
    platform.current = name;
    await widgetBridge.save("{}");
    expect(save).toHaveBeenCalledWith({ json: "{}" });
  });

  it("앱 묶음을 브라우저로 열면 넘기지 않는다", async () => {
    platform.current = "web";
    await widgetBridge.save("{}");
    expect(save).not.toHaveBeenCalled();
  });
});
