import { describe, expect, it } from "vitest";
import { readChannel, readUtm } from "./utm";

describe("AC-1 UTM으로 유입 채널과 소재를 읽는다", () => {
  it.each([
    ["?utm_source=instagram", "instagram"],
    ["?utm_source=Instagram&utm_medium=paid", "instagram"],
    ["?utm_source=ig", "instagram"],
    ["?utm_source=tiktok", "tiktok"],
    ["?utm_source=youtube", "youtube"],
    ["?utm_source=YT", "youtube"],
    ["?utm_source=threads", "threads"],
    ["?utm_source=kakao", "kakao"],
    ["?utm_source=KakaoTalk", "kakao"],
    ["?utm_source=naver", "other"],
    ["?utm_source=%E0%A4%A", "other"],
    ["?utm_source=", "direct"],
    ["", "direct"],
    ["?other=1", "direct"],
    ["?utm_source=constructor", "other"],
  ])("AC-1 %s 는 채널 %s", (search, channel) => {
    expect(readUtm(search).channel).toBe(channel);
  });

  it.each([
    ["?utm_content=a", "a"],
    ["?utm_content=B", "b"],
    ["?utm_content=c", "c"],
    ["?utm_content=d", "none"],
    ["?utm_content=a1", "none"],
    ["?utm_content=%EC%A0%9C%EB%AA%A9", "none"],
    ["", "none"],
  ])("AC-1 %s 는 소재 %s", (search, creative) => {
    expect(readUtm(search).creative).toBe(creative);
  });

  it("AC-1 고정 목록 밖의 값은 어떤 문자열이든 그대로 나가지 않는다", () => {
    expect(JSON.stringify(readUtm("?utm_source=kim@example.com&utm_content=secret"))).not.toMatch(/kim|secret/);
  });
});

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const INSTAGRAM = `${IPHONE} Instagram 360.0.0.0 (iPhone15,2; iOS 18_1; ko_KR)`;
const land = (over: Partial<Parameters<typeof readChannel>[0]>) => readChannel({ search: "", referrer: "", userAgent: CHROME, host: "fumineko.com", ...over });

describe("AC-1 UTM이 있으면 그것이 이긴다", () => {
  it("AC-1 들어온 사이트와 앱 안 브라우저보다 UTM 출처가 먼저다", () => {
    const result = land({ search: "?utm_source=tiktok&utm_content=b", referrer: "https://l.instagram.com/", userAgent: INSTAGRAM });
    expect(result).toEqual({ channel: "tiktok", creative: "b" });
  });

  it("AC-1 출처가 목록 밖이면 other이고 들어온 사이트로 넘어가지 않는다", () => {
    expect(land({ search: "?utm_source=naver", referrer: "https://www.google.com/" }).channel).toBe("other");
  });
});

describe("AC-2 UTM이 없으면 들어온 사이트로 정한다", () => {
  it.each([
    ["https://l.instagram.com/?u=https%3A%2F%2Ffumineko.com", "instagram"],
    ["https://www.instagram.com/", "instagram"],
    ["https://www.threads.net/", "threads"],
    ["https://l.threads.com/", "threads"],
    ["https://www.tiktok.com/", "tiktok"],
    ["https://m.youtube.com/", "youtube"],
    ["https://youtu.be/", "youtube"],
    ["https://www.google.com/", "search"],
    ["https://www.google.co.kr/", "search"],
    ["https://www.bing.com/", "search"],
    ["https://duckduckgo.com/", "search"],
    ["https://m.search.naver.com/search.naver?query=x", "search"],
    ["https://search.daum.net/", "search"],
    ["https://search.yahoo.co.jp/", "search"],
    ["https://blog.naver.com/someone/123", "other"],
    ["https://cafe.daum.net/x", "other"],
    ["https://talk.kakao.com/", "kakao"],
    ["https://kakaotalk.com/", "kakao"],
    ["https://notinstagram.com/", "other"],
    ["https://instagram.com.evil.example/", "other"],
    ["https://x.com/", "other"],
    ["android-app://com.instagram.android/", "instagram"],
    ["android-app://com.kakao.talk/", "kakao"],
    ["android-app://com.example.reader/", "other"],
  ])("AC-2 %s 는 채널 %s", (referrer, channel) => {
    expect(land({ referrer }).channel).toBe(channel);
  });

  it.each([
    ["https://fumineko.com/ko", "fumineko.com"],
    ["https://www.fumineko.com/", "fumineko.com"],
    ["https://fumineko-git-x.vercel.app/ko", "fumineko-git-x.vercel.app"],
    ["", "fumineko.com"],
    ["not a url", "fumineko.com"],
  ])("AC-2 우리 사이트나 빈 값(%s)이면 다음 기준으로 넘어간다", (referrer, host) => {
    expect(land({ referrer, host, userAgent: INSTAGRAM }).channel).toBe("instagram");
    expect(land({ referrer, host }).channel).toBe("direct");
  });
});

describe("AC-3 UTM도 바깥 사이트도 없으면 앱 안 브라우저 종류로 정한다", () => {
  it.each([
    [INSTAGRAM, "instagram"],
    [`${IPHONE} Barcelona 360.0.0.0 Instagram 360.0.0.0`, "threads"],
    [`${IPHONE} musical_ly_37.0 BytedanceWebview/d8a21c6`, "tiktok"],
    [`${IPHONE} KAKAOTALK 10.8.0`, "kakao"],
    [`${IPHONE} [FBAN/FBIOS;FBAV/490.0]`, "direct"],
    [`${IPHONE} Line/14.0.0`, "direct"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", "direct"],
    [CHROME, "direct"],
  ])("AC-3 %s 는 채널 %s", (userAgent, channel) => {
    expect(land({ userAgent }).channel).toBe(channel);
  });
});

describe("AC-6 판정에 쓴 문자열은 그대로 나가지 않는다", () => {
  it("AC-6 들어온 사이트 주소와 사용자 에이전트 원문 대신 목록의 값만 돌려준다", () => {
    const result = land({ search: "?utm_content=secret", referrer: "https://kim.example.com/p?email=kim@example.com", userAgent: "Secret-Agent/1.0" });
    expect(result).toEqual({ channel: "other", creative: "none" });
  });
});
