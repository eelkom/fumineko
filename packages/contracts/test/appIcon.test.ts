import { describe, expect, it } from "vitest";
import { APP_ICON_IDS, APP_ICONS, appIconOf } from "../src/appIcon";

describe("앱 아이콘", () => {
  it("기본이 맨 앞이고 대체 아이콘 이름이 없다", () => {
    expect(APP_ICON_IDS[0]).toBe("basic");
    expect(APP_ICONS.basic).toBeNull();
  });

  it("기기가 알려 준 이름으로 아이콘을 찾고, 모르는 이름이나 null은 기본이다", () => {
    expect(appIconOf("AppIconNight")).toBe("night");
    expect(appIconOf(null)).toBe("basic");
    expect(appIconOf("Unknown")).toBe("basic");
  });
});
