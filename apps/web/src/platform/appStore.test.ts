import { describe, expect, it } from "vitest";
import { appStoreUrl, iosAppId } from "./appStore";

describe("App Store 주소", () => {
  it("숫자 앱 ID가 있으면 App Store 주소를 만든다", () => {
    expect(iosAppId("6740000000")).toBe("6740000000");
    expect(appStoreUrl("6740000000")).toBe("https://apps.apple.com/app/id6740000000");
  });

  it("앱 ID가 비었거나 숫자가 아니면 앱 받기 길을 숨긴다", () => {
    expect(iosAppId(undefined)).toBeNull();
    expect(iosAppId("")).toBeNull();
    expect(iosAppId("id674")).toBeNull();
    expect(appStoreUrl(null)).toBeNull();
  });
});
