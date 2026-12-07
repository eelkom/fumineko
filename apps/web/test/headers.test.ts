// @vitest-environment node
import { describe, expect, it } from "vitest";
import config from "../next.config";

/** Next.js의 경로 매칭을 단순히 흉내 낸다. 실제 응답 헤더는 웹 E2E에서 확인한다. */
const headerFor = async (path: string) => {
  const rules = (await config.headers?.()) ?? [];
  const toRegex = (source: string) =>
    new RegExp(`^${source.replace("/:path*", "(?:/.*)?").replace("/:path+", "/.+").replace(/:\w+/g, "[^/]+")}$`);
  return rules.filter((r) => toRegex(r.source).test(path)).flatMap((r) => r.headers);
};

describe("AC-9 검색 노출", () => {
  it("AC-9 웹 앱 첫 화면 아래 경로는 noindex 헤더를 낸다", async () => {
    expect(await headerFor("/ko/app/me")).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
    expect(await headerFor("/ja/app/report")).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
  });

  it("AC-9 웹 앱 첫 화면과 공개 페이지에는 noindex를 붙이지 않는다", async () => {
    expect(await headerFor("/ko/app")).toEqual([]);
    expect(await headerFor("/en/app")).toEqual([]);
    expect(await headerFor("/ja/n/c01")).toEqual([]);
    expect(await headerFor("/robots.txt")).toEqual([]);
    expect(await headerFor("/sitemap.xml")).toEqual([]);
  });
});
