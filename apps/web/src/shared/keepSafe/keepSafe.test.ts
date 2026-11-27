import { describe, expect, it } from "vitest";
import { keepSafeWay, outsideBrowserUrl } from "./keepSafe";

const browser = (userAgent: string) => ({ userAgent, standalone: false, touch: false });

describe("AC-4 AC-5 기기에 맞는 기록 지키기 안내", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", "ios"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", "android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 300.0.0.0", "inApp"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]", "inApp"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Twitter for iPhone", "inApp"],
    ["Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 musical_ly_37.0.0", "inApp"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari Line/14.0.0", "inApp"],
    ["Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK 10.8.0", "inApp"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 NAVER(inapp; search; 2000; 12.10.1)", "inApp"],
    ["Mozilla/5.0 (Linux; Android 15; SM-S928N Build/AP3A; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36", "inApp"],
  ])("%s 는 %s 탭을 먼저 연다", (ua, way) => {
    expect(keepSafeWay(browser(ua))).toBe(way);
  });

  it("터치 화면 Mac은 iPad로 보고, 터치 없는 데스크톱에는 홈 화면이 없어 안내하지 않는다", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
    expect(keepSafeWay({ userAgent: mac, standalone: false, touch: true })).toBe("ios");
    expect(keepSafeWay(browser(mac))).toBeNull();
  });

  it("홈 화면에서 연 앱이면 앱 안 브라우저여도 안내하지 않는다", () => {
    expect(keepSafeWay({ userAgent: "Mozilla/5.0 (iPhone) Instagram 300.0", standalone: true, touch: true })).toBeNull();
  });
});

describe("바깥 브라우저로 여는 주소", () => {
  const href = "https://example.com/ko/app/me?x=1";
  it("AC-2 LINE은 주소에 openExternalBrowser=1을 붙인다", () => {
    expect(outsideBrowserUrl("Mozilla/5.0 (iPhone) Line/14.0.0", href)).toEqual({ kind: "line", url: "https://example.com/ko/app/me?x=1&openExternalBrowser=1" });
  });
  it("AC-2 Android 앱 안 브라우저는 Chrome으로 여는 intent 주소를 준다", () => {
    expect(outsideBrowserUrl("Mozilla/5.0 (Linux; Android 14; wv) Instagram 300", href)).toEqual({
      kind: "chrome",
      url: "intent://example.com/ko/app/me?x=1#Intent;scheme=https;package=com.android.chrome;end",
    });
  });
  it("AC-2 iPhone의 다른 앱 안 브라우저와 보통 브라우저는 길이 없다", () => {
    expect(outsideBrowserUrl("Mozilla/5.0 (iPhone) Instagram 300", href)).toBeNull();
    expect(outsideBrowserUrl("Mozilla/5.0 (Linux; Android 14) Chrome/130", href)).toBeNull();
  });
});
