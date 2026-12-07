import { afterEach, describe, expect, it, vi } from "vitest";
import { isCampaignKey, POSTHOG_OPTIONS, scrubCapture, startPostHog } from "./posthog";

const sdk = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), register: vi.fn() }));
vi.mock("posthog-js/dist/module.slim.no-external", () => ({ default: sdk }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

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

  it("AC-3 웹 빌드의 배포 환경은 Vercel이 넣는 값이다", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    startPostHog("phc_test", "https://us.i.posthog.com");
    expect(sdk.register).toHaveBeenLastCalledWith({ deploy_env: "preview" });
  });

  it("AC-3 앱 빌드의 배포 환경은 app이다", async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "app");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.resetModules();
    const { startPostHog: startInApp } = await import("./posthog");
    startInApp("phc_test", "https://us.i.posthog.com");
    expect(sdk.register).toHaveBeenLastCalledWith({ deploy_env: "app" });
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

  it("AC-5 SDK가 주소의 캠페인 값을 모으지 않는다", () => {
    expect(POSTHOG_OPTIONS.save_campaign_params).toBe(false);
  });

  it("AC-5 캠페인 값 원문은 이벤트, 처음 값, 세션 첫 값, 사람 속성 어디에도 남기지 않는다", () => {
    const result = scrubCapture({
      uuid: "u",
      event: "app_first_opened",
      properties: {
        utm_source: "kim@example.com",
        utm_campaign: "secret",
        gclid: "abc",
        fbclid: "def",
        $session_entry_utm_source: "secret",
        $session_entry_gclid: "abc",
        ph_keyword: "후미 일기",
        $session_entry_ph_keyword: "후미 일기",
        channel: "instagram",
        first_channel: "instagram",
      },
      $set: { utm_medium: "secret" },
      $set_once: { $initial_utm_source: "secret", $initial_fbclid: "def", $initial_ph_keyword: "후미 일기", $initial_referring_domain: "l.instagram.com" },
    });
    expect(result?.properties).toEqual({ channel: "instagram", first_channel: "instagram" });
    expect(result?.$set).toEqual({});
    expect(result?.$set_once).toEqual({ $initial_referring_domain: "l.instagram.com" });
  });

  it.each([
    ["utm_source", true],
    ["UTM_Term", true],
    ["$initial_gclid", true],
    ["$session_entry_utm_content", true],
    ["$initial_ph_keyword", true],
    ["oppref", true],
    ["$search_engine", false],
    ["channel", false],
    ["first_creative", false],
    ["$referring_domain", false],
  ])("AC-5 %s 는 캠페인 값 속성인가: %s", (key, expected) => {
    expect(isCampaignKey(key)).toBe(expected);
  });

  it("공유 쪽지 AC-1 SDK가 붙이는 현재 주소, 경로, 처음 값, 세션 첫 값에서 쪽지 번호를 접는다", () => {
    const result = scrubCapture({
      uuid: "u",
      event: "note_page_viewed",
      properties: {
        $current_url: "https://fumineko.com/ko/n/c01?utm_source=kakao",
        $pathname: "/ko/n/c01",
        $session_entry_url: "https://fumineko.com/ja/n/first#x",
        $session_entry_pathname: "/ja/n/first",
        $referrer: "https://fumineko.com/ko/n/c01",
        first_page: "note",
      },
      $set_once: { $initial_current_url: "https://fumineko.com/en/n/c01", $initial_pathname: "/en/n/c01?x=1" },
    });
    expect(JSON.stringify(result)).not.toMatch(/c01|first#|\/n\/first/);
    expect(result?.properties).toMatchObject({
      $current_url: "https://fumineko.com/ko/n/[id]",
      $pathname: "/ko/n/[id]",
      $session_entry_url: "https://fumineko.com/ja/n/[id]",
      $session_entry_pathname: "/ja/n/[id]",
      $referrer: "https://fumineko.com",
      first_page: "note",
    });
    expect(result?.$set_once).toEqual({ $initial_current_url: "https://fumineko.com/en/n/[id]", $initial_pathname: "/en/n/[id]" });
  });

  it("공유 쪽지 AC-1 주소를 문장에 넣는 SDK의 속도 제한 경고는 보내지 않는다", () => {
    const warning = { uuid: "u", event: "$$client_ingestion_warning", properties: { $$client_ingestion_warning_message: "rate limited on https://fumineko.com/ko/n/c01" } };
    expect(scrubCapture(warning)).toBeNull();
  });

  it("공유 쪽지 AC-1 앱 화면의 경로는 그대로 둔다", () => {
    expect(scrubCapture({ uuid: "u", event: "app_visited", properties: { $pathname: "/ko/app/me", $current_url: "https://fumineko.com/ko/app" } })?.properties).toEqual({
      $pathname: "/ko/app/me",
      $current_url: "https://fumineko.com/ko/app",
    });
  });

  it("보내지 않기로 한 이벤트(null)는 그대로 둔다", () => {
    expect(scrubCapture(null)).toBeNull();
  });
});
