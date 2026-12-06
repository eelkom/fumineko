import { describe, expect, it } from "vitest";
import { toReportedUrl, toReportableEvent } from "./vercelEvent";

const open = { isInternal: () => false, hasGpc: () => false };
const pageview = (url: string) => ({ type: "pageview" as const, url });

describe("Vercel 방문 통계로 보내는 주소", () => {
  it("AC-2 utm_ 밖의 검색어와 해시를 뗀다", () => {
    expect(toReportedUrl("https://fumineko.com/ko/app?code=abc&utm_source=instagram&utm_content=a#top")).toBe(
      "https://fumineko.com/ko/app?utm_source=instagram&utm_content=a",
    );
    expect(toReportedUrl("https://fumineko.com/ko/app?internal=1")).toBe("https://fumineko.com/ko/app");
    expect(toReportedUrl("https://fumineko.com/ja")).toBe("https://fumineko.com/ja");
  });

  it("AC-3 쪽지 공유 링크는 모든 언어에서 번호를 [id]로 묶는다", () => {
    for (const lang of ["ko", "en", "ja"]) {
      expect(toReportedUrl(`https://fumineko.com/${lang}/n/9f2c1b?utm_source=ig`)).toBe(`https://fumineko.com/${lang}/n/[id]?utm_source=ig`);
    }
    expect(toReportedUrl("https://fumineko.com/ko/app/me")).toBe("https://fumineko.com/ko/app/me");
  });

  it("AC-4 내 기기 표시나 GPC 신호가 있으면 보내지 않는다", () => {
    expect(toReportableEvent(pageview("https://fumineko.com/ko"), { ...open, isInternal: () => true })).toBeNull();
    expect(toReportableEvent(pageview("https://fumineko.com/ko"), { ...open, hasGpc: () => true })).toBeNull();
  });

  it("AC-1 표시가 없으면 주소만 다듬어 그대로 보낸다", () => {
    expect(toReportableEvent(pageview("https://fumineko.com/ko/n/abc?x=1"), open)).toEqual(pageview("https://fumineko.com/ko/n/[id]"));
  });
});
