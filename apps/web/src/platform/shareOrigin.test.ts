import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** 빌드 대상은 모듈을 읽을 때 정해지므로 값을 바꾼 뒤 새로 읽는다 */
const load = async (target: string) => {
  vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", target);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fumineko.com");
  vi.resetModules();
  return (await import("./shareOrigin")).shareOrigin;
};

describe("공유 링크 주소", () => {
  it("AC-1 앱 빌드는 앱 안 주소가 아니라 공개 웹 주소로 링크를 만든다", async () => {
    expect(window.location.origin).not.toBe("https://fumineko.com");
    expect((await load("app"))()).toBe("https://fumineko.com");
  });

  it("AC-2 웹은 그 페이지를 연 주소로 링크를 만든다", async () => {
    expect((await load(""))()).toBe(window.location.origin);
  });

  it("AC-3 앱 빌드 명령이 공개 웹 주소를 넣어 빌드한다", () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, "../../package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts["build:app"]).toMatch(/NEXT_PUBLIC_SITE_URL=https:\/\/fumineko\.com .*next build/);
  });
});
