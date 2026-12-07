import type { ErrorEvent } from "@sentry/nextjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keepBreadcrumb, scrubEvent, SENTRY_OPTIONS } from "./options";

describe("AC-3 Sentry로 보내기 전 전처리", () => {
  it("AC-3 사용자 IP와 쿠키를 보내지 않고, 트레이싱과 세션 녹화를 쓰지 않는다", () => {
    expect(SENTRY_OPTIONS.sendDefaultPii).toBe(false);
    expect(SENTRY_OPTIONS).not.toHaveProperty("tracesSampleRate");
    expect(SENTRY_OPTIONS).not.toHaveProperty("replaysSessionSampleRate");
    expect(SENTRY_OPTIONS).not.toHaveProperty("integrations");
  });

  it("AC-3 사용자, 추가 데이터, 요청 본문·쿠키·헤더, 주소의 검색어를 뺀다. 기기를 알 User-Agent는 남긴다", () => {
    const event: ErrorEvent = {
      type: undefined,
      message: "save failed",
      user: { id: "u1", ip_address: "203.0.113.7", username: "후미" },
      extra: { note: "오늘 너무 힘들었다" },
      request: {
        url: "https://fumi.vercel.app/ko/app/me?name=%ED%9B%84%EB%AF%B8#top",
        method: "GET",
        query_string: "name=후미",
        cookies: { session: "s" },
        data: { note: "오늘 너무 힘들었다" },
        headers: { "User-Agent": "Mozilla/5.0", Referer: "https://fumi.vercel.app/ko/app?name=후미", Cookie: "session=s" },
      },
      tags: { digest: "123" },
    };
    const scrubbed = scrubEvent(event);
    expect(scrubbed).toEqual({
      type: undefined,
      message: "save failed",
      request: { url: "https://fumi.vercel.app/ko/app/me", method: "GET", headers: { "User-Agent": "Mozilla/5.0" } },
      tags: { digest: "123" },
    });
    expect(JSON.stringify(scrubbed)).not.toMatch(/후미|힘들|203\.0\.113|session/);
  });

  it("AC-3 화면 이동 기록만 남기고 누른 요소, 콘솔, 요청 기록은 버린다", () => {
    expect(keepBreadcrumb({ category: "ui.click", message: "button[aria-label=\"후미 쓰다듬기\"]" })).toBeNull();
    expect(keepBreadcrumb({ category: "console", message: "오늘 너무 힘들었다" })).toBeNull();
    expect(keepBreadcrumb({ category: "fetch", data: { url: "/api" } })).toBeNull();
    expect(keepBreadcrumb({ category: "navigation", data: { from: "/ko/app?x=1", to: "/ko/app/me#top" } })).toEqual({
      category: "navigation",
      data: { from: "/ko/app", to: "/ko/app/me" },
    });
  });

  it("AC-3 서버 오류의 요청 경로에서도 검색어를 뗀다", () => {
    const scrubbed = scrubEvent({
      type: undefined,
      contexts: { nextjs: { request_path: "/ko/app?remember=1&name=후미", router_kind: "App Router" } },
    });
    expect(scrubbed.contexts).toEqual({ nextjs: { request_path: "/ko/app", router_kind: "App Router" } });
  });

  it("이벤트에 남은 기록도 같은 규칙으로 거른다", () => {
    const scrubbed = scrubEvent({
      type: undefined,
      breadcrumbs: [
        { category: "console", message: "후미" },
        { category: "navigation", data: { from: "/ko", to: "/ko/app?y=2" } },
      ],
    });
    expect(scrubbed.breadcrumbs).toEqual([{ category: "navigation", data: { from: "/ko", to: "/ko/app" } }]);
  });
});

describe("앱과 웹 나눠 보기", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("AC-2 앱 빌드는 environment를 app으로 보낸다", async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "app");
    vi.resetModules();
    const { SENTRY_OPTIONS: app } = await import("./options");
    expect(app).toHaveProperty("environment", "app");
  });

  it("AC-2 웹 빌드는 environment를 정하지 않아 배포가 넣는 값을 쓴다", () => {
    expect(SENTRY_OPTIONS).not.toHaveProperty("environment");
  });
});
