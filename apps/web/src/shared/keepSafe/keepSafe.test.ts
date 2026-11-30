import { describe, expect, it } from "vitest";
import { clearHandoffHash, handoffLink, inAppLoginWorks, keepSafeWay, outsideBrowserUrl, readHandoffText, safariUrl } from "./keepSafe";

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

describe("앱 안 브라우저에서 로그인이 되는가", () => {
  it("AC-4 iPhone 앱 안 브라우저만 그 창에서 로그인이 된다고 보고, Android 웹뷰와 보통 브라우저는 아니다", () => {
    expect(inAppLoginWorks("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 300.0.0.0")).toBe(true);
    expect(inAppLoginWorks("Mozilla/5.0 (Linux; Android 14; wv) Instagram 300")).toBe(false);
    expect(inAppLoginWorks("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(inAppLoginWorks("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Instagram 300.0", true)).toBe(true);
    expect(inAppLoginWorks("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Instagram 300.0", false)).toBe(false);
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

describe("이어받기 링크", () => {
  const href = "https://example.com/ko/app?date=2026-11-01#top";
  it("AC-4 기록은 주소의 # 뒤에만 담고 경로와 쿼리에는 없다", () => {
    const link = new URL(handoffLink(href, "ko", "%7B%22v%22%3A1%7D"));
    expect(link.origin + link.pathname + link.search).toBe("https://example.com/ko/app");
    expect(link.hash).toBe("#h=%7B%22v%22%3A1%7D");
  });

  it("AC-2 주소의 UTM은 링크에 이어 가고 다른 쿼리는 버린다(봉투와 UTM만 담긴다)", () => {
    const withUtm = "https://example.com/ko/app?date=2026-11-01&utm_source=instagram&utm_content=b&utm_medium=paid&utm_campaign=x&utm_term=y#top";
    const link = new URL(handoffLink(withUtm, "ko", "abc"));
    expect(Object.fromEntries(link.searchParams)).toEqual({ utm_source: "instagram", utm_content: "b" });
    expect(link.hash).toBe("#h=abc");
  });

  it("AC-3 Android 앱 안 브라우저의 Chrome 주소와 LINE 주소는 # 뒤를 그대로 들고 간다", () => {
    const link = "https://example.com/ko/app#h=abc";
    expect(outsideBrowserUrl("Mozilla/5.0 (Linux; Android 14; wv) Instagram 300", link)?.url).toBe(
      "intent://example.com/ko/app#h=abc#Intent;scheme=https;package=com.android.chrome;end",
    );
    expect(outsideBrowserUrl("Mozilla/5.0 (iPhone) Line/14.0.0", link)?.url).toBe("https://example.com/ko/app?openExternalBrowser=1#h=abc");
  });

  it("AC-3 iPhone은 Safari로 여는 주소를 준다", () => {
    expect(safariUrl("https://example.com/ko/app#h=abc")).toBe("x-safari-https://example.com/ko/app#h=abc");
  });

  it("AC-5 봉투를 읽어도 주소는 그대로이고, 저장한 뒤 지우면 새로 고치거나 공유해도 다시 담기지 않는다", () => {
    history.replaceState(null, "", "/ko/app?x=1#h=abc");
    expect(readHandoffText()).toBe("abc");
    expect(location.hash).toBe("#h=abc");
    clearHandoffHash();
    expect(location.pathname + location.search + location.hash).toBe("/ko/app?x=1");
    expect(readHandoffText()).toBeNull();
    history.replaceState(null, "", "/ko/app#top");
    clearHandoffHash();
    expect(location.hash).toBe("#top");
  });
});
