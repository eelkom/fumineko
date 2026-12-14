import { describe, expect, it } from "vitest";
import { screenOfWidgetUrl } from "./widgetUrl";

describe("위젯이 여는 주소", () => {
  it("AC-10 fumineko://today는 오늘 화면이다", () => {
    expect(screenOfWidgetUrl("fumineko://today")).toBe("/app");
  });

  it("FR-WIDGET-06 AC-6 fumineko://yard는 후미 탭이다(마당 위젯과 잠긴 단골 위젯)", () => {
    expect(screenOfWidgetUrl("fumineko://yard")).toBe("/app/me");
  });

  it("AC-10 fumineko://report는 돌아보기 화면이다", () => {
    expect(screenOfWidgetUrl("fumineko://report")).toBe("/app/report");
  });

  it("AC-10 끝 빗금, 대문자, 붙은 질의는 같은 화면으로 읽는다", () => {
    expect(screenOfWidgetUrl("fumineko://today/")).toBe("/app");
    expect(screenOfWidgetUrl("FUMINEKO://Report")).toBe("/app/report");
    expect(screenOfWidgetUrl("fumineko://report?from=widget")).toBe("/app/report");
  });

  it("AC-10 모르는 화면, 더 깊은 경로, 다른 스킴은 무시한다", () => {
    expect(screenOfWidgetUrl("fumineko://me")).toBeNull();
    expect(screenOfWidgetUrl("fumineko://report/2026-12")).toBeNull();
    expect(screenOfWidgetUrl("fumineko:report")).toBeNull();
    expect(screenOfWidgetUrl("https://fumineko.com/ko/app/report/")).toBeNull();
    expect(screenOfWidgetUrl("com.googleusercontent.apps.x://oauth")).toBeNull();
    expect(screenOfWidgetUrl("")).toBeNull();
    expect(screenOfWidgetUrl("not a url")).toBeNull();
  });
});
