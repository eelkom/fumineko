import fc from "fast-check";
import { describe, expect, expectTypeOf, it } from "vitest";
import { createTracker, EVENTS, type AnalyticsEvent, type EventMap } from "../src";

/** 어떤 이벤트의 어떤 속성이든 넓은 string을 받으면 그 속성 이름 */
type StringProps = {
  [N in keyof EventMap]: { [K in keyof EventMap[N]]: string extends EventMap[N][K] ? K : never }[keyof EventMap[N]];
}[keyof EventMap];

const FORBIDDEN = /note|text|body|name|mood|crisis|distress|risk|date|url|path|query|email|id$/i;

describe("AC-3 분석 이벤트에는 개인 정보가 실리지 않는다", () => {
  it("AC-3 이벤트 속성은 자유 문자열을 받지 않는다(타입)", () => {
    expectTypeOf<StringProps>().toEqualTypeOf<never>();
    // 속성 없는 이벤트도 아무 키나 받지 않는다
    expectTypeOf<{ note: string }>().not.toExtend<EventMap["app_first_opened"]>();
  });

  it("AC-3 속성 종류는 정수, 참거짓, 정해진 값 셋뿐이다", () => {
    for (const fields of Object.values(EVENTS))
      for (const field of Object.values(fields)) expect(["count", "bool", "oneOf"]).toContain(field.kind);
  });

  it("AC-3 본문, 이름, 기분, 날짜, 주소를 뜻하는 속성 이름이 없다(있고 없음만 알리는 has_ 참거짓은 뺀다)", () => {
    const keys = Object.values(EVENTS).flatMap((fields) =>
      Object.entries(fields).flatMap(([key, field]) => (field.kind === "bool" && key.startsWith("has_") ? [] : [key])),
    );
    expect(keys.filter((k) => FORBIDDEN.test(k))).toEqual([]);
  });

  it("AC-3 타입을 우회해 끼운 문자열은 어디로도 나가지 않는다", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 3 }), fc.constantFrom(...(Object.keys(EVENTS) as (keyof EventMap)[])), (text, name) => {
        const sent: AnalyticsEvent[] = [];
        const { track } = createTracker({ sink: () => (e) => sent.push(e) });
        track(name, { note: text } as never);
        track("entry_created", { recorded_days: 1, streak: 1, has_note: true, note: text } as never);
        track("web_vital", { metric: text, value_ms: 1, rating: "good", screen: "today", navigation: "navigate" } as never);
        expect(JSON.stringify(sent)).not.toContain(text);
      }),
    );
  });
});

describe("AC-6 유입 측정에는 앱 안 브라우저 여부가 붙는다", () => {
  it("AC-6 처음 열림은 in_app과 이어받기로 왔는지를 함께 보낸다", () => {
    expectTypeOf<EventMap["app_first_opened"]>().toEqualTypeOf<{
      readonly in_app: boolean;
      readonly src: "direct" | "handoff";
      readonly channel: "instagram" | "tiktok" | "youtube" | "threads" | "other" | "direct";
      readonly creative: "a" | "b" | "c" | "none";
    }>();
    const sent: AnalyticsEvent[] = [];
    const { track } = createTracker({ sink: () => (e) => sent.push(e) });
    track("app_first_opened", { in_app: true, src: "handoff", channel: "instagram", creative: "a" });
    expect(sent).toEqual([{ name: "app_first_opened", props: { in_app: true, src: "handoff", channel: "instagram", creative: "a" } }]);
  });
});

describe("AC-1 채널과 소재는 정해진 값만 받는다", () => {
  it("AC-1 목록 밖 채널과 소재를 끼워도 나가지 않는다", () => {
    const sent: AnalyticsEvent[] = [];
    const { track } = createTracker({ sink: () => (e) => sent.push(e) });
    track("app_first_opened", { in_app: false, src: "direct", channel: "kim@example.com", creative: "secret" } as never);
    expect(sent).toEqual([]);
  });
});

describe("AC-3 AC-4 AC-5 재방문, 답장 확인, 공유 이벤트는 정수, 참거짓, 정해진 값만 싣는다", () => {
  it("AC-3 AC-4 AC-5 속성 모양", () => {
    expectTypeOf<EventMap["app_visited"]>().toEqualTypeOf<{ readonly days_since_first: number }>();
    expectTypeOf<EventMap["reply_opened"]>().toEqualTypeOf<{ readonly recorded_days: number }>();
    expectTypeOf<EventMap["share_completed"]>().toEqualTypeOf<{ readonly how: "file" | "save" | "copy" }>();
    expect(EVENTS.share_opened).toEqual({});
  });
});
