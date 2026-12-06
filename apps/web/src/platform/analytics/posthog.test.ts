import { afterEach, describe, expect, it, vi } from "vitest";
import { POSTHOG_OPTIONS, scrubCapture, startPostHog } from "./posthog";

const sdk = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), register: vi.fn() }));
vi.mock("posthog-js/dist/module.slim.no-external", () => ({ default: sdk }));

afterEach(() => vi.restoreAllMocks());

describe("PostHog 설정", () => {
  it("이용 분석 AC-1 화면을 스스로 모으는 기능은 모두 끄고, 익명 식별자는 쿠키 없이 localStorage에만 남긴다", () => {
    expect(POSTHOG_OPTIONS).toMatchObject({
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_performance: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      persistence: "localStorage",
      person_profiles: "identified_only",
    });
    expect(JSON.stringify(POSTHOG_OPTIONS)).not.toMatch(/cookie/i);
  });

  it("이용 분석 AC-1 localStorage를 쓸 수 없으면 쿠키로 내려가지 않고 기기에 남기지 않는다", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    startPostHog("phc_test", "https://us.i.posthog.com");
    expect(sdk.init).toHaveBeenLastCalledWith("phc_test", { ...POSTHOG_OPTIONS, persistence: "memory", api_host: "https://us.i.posthog.com" });
  });

  it("켤 때 그 설정과 주소를 넘기고, 배포 환경을 모든 이벤트에 붙인다", () => {
    const client = startPostHog("phc_test", "https://us.i.posthog.com");
    expect(sdk.init).toHaveBeenCalledWith("phc_test", { ...POSTHOG_OPTIONS, api_host: "https://us.i.posthog.com" });
    expect(sdk.register).toHaveBeenCalledWith({ deploy_env: "unknown" });
    expect(client).toBe(sdk);
  });
});

describe("AC-3 SDK가 붙이는 주소 속성", () => {
  it("AC-3 현재 주소의 검색어와 해시를 떼고, 유입 경로는 사이트 이름만 남긴다", () => {
    const result = scrubCapture({
      uuid: "u",
      event: "login_completed",
      properties: {
        $current_url: "https://fumi.vercel.app/ko/app?code=abc#token",
        $pathname: "/ko/app",
        $referrer: "https://l.instagram.com/?u=https%3A%2F%2Ffumi.vercel.app&e=AT0abc",
        $referring_domain: "l.instagram.com",
        $browser: "Safari",
        streak: 2,
      },
      $set_once: { $initial_current_url: "https://fumi.vercel.app/ja?ref=friend", $initial_referrer: "$direct" },
    });
    expect(result?.properties).toEqual({
      $current_url: "https://fumi.vercel.app/ko/app",
      $pathname: "/ko/app",
      $referrer: "https://l.instagram.com",
      $referring_domain: "l.instagram.com",
      $browser: "Safari",
      streak: 2,
    });
    expect(result?.$set_once).toEqual({ $initial_current_url: "https://fumi.vercel.app/ja", $initial_referrer: "$direct" });
  });

  it("보내지 않기로 한 이벤트(null)는 그대로 둔다", () => {
    expect(scrubCapture(null)).toBeNull();
  });
});
