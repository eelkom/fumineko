import { describe, expect, it } from "vitest";
import { readUtm } from "./utm";

describe("AC-1 UTM으로 유입 채널과 소재를 읽는다", () => {
  it.each([
    ["?utm_source=instagram", "instagram"],
    ["?utm_source=Instagram&utm_medium=paid", "instagram"],
    ["?utm_source=ig", "instagram"],
    ["?utm_source=tiktok", "tiktok"],
    ["?utm_source=youtube", "youtube"],
    ["?utm_source=YT", "youtube"],
    ["?utm_source=threads", "threads"],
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
