import { describe, expect, it } from "vitest";
import { screenOf, toVitalEvent } from "./vitals";

describe("체감 성능 이벤트", () => {
  it("LCP를 반올림한 ms와 화면 이름으로 바꾸고 주소는 싣지 않는다", () => {
    const event = toVitalEvent({ name: "LCP", value: 1234.6, rating: "good", navigationType: "navigate" }, "/ko/app");
    expect(event).toEqual({ metric: "LCP", value_ms: 1235, rating: "good", screen: "today", navigation: "navigate" });
    expect(JSON.stringify(event)).not.toContain("/ko");
  });

  it("LCP와 INP 말고는, 모르는 값이면, 웹 앱 밖에서 시작한 탐색이면 남기지 않는다", () => {
    expect(toVitalEvent({ name: "CLS", value: 0.1, rating: "good", navigationType: "navigate" }, "/ko/app")).toBeNull();
    expect(toVitalEvent({ name: "INP", value: 80, rating: "good", navigationType: "unknown" }, "/ko/app")).toBeNull();
    expect(toVitalEvent({ name: "LCP", value: 900, rating: "good", navigationType: "navigate" }, "/ko")).toBeNull();
  });

  it("언어와 끝 빗금을 떼고 웹 앱 화면을 고른다", () => {
    expect(screenOf("/en/app/me")).toBe("me");
    expect(screenOf("/ko/app/report")).toBe("report");
    expect(screenOf("/ja/app/")).toBe("today");
    expect(screenOf("/ko")).toBeNull();
    expect(screenOf("/ko/app/constructor")).toBeNull();
  });
});
