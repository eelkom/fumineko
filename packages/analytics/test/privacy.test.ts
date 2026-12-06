import fc from "fast-check";
import { describe, expect, expectTypeOf, it } from "vitest";
import { CHANNELS, CREATIVES, createTracker, EVENTS, FIRST_PAGES, FIRST_TOUCH, parseFirstTouch, type AnalyticsEvent, type EventMap, type FirstTouch } from "../src";

/** 어떤 이벤트의 어떤 속성이든 넓은 string을 받으면 그 속성 이름 */
type StringProps = {
  [N in keyof EventMap]: { [K in keyof EventMap[N]]: string extends EventMap[N][K] ? K : never }[keyof EventMap[N]];
}[keyof EventMap];

const FORBIDDEN = /note|text|body|name|mood|distress|risk|date|url|path|query|email|id$/i;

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
      readonly channel: "instagram" | "tiktok" | "youtube" | "threads" | "kakao" | "search" | "other" | "direct";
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

describe("AC-6 모든 이벤트에 붙는 처음 채널도 정해진 값만 싣는다", () => {
  it("AC-6 처음 채널과 소재의 속성은 정해진 값 종류이고 금지된 이름이 없다", () => {
    for (const field of Object.values(FIRST_TOUCH)) expect(field.kind).toBe("oneOf");
    expect(Object.keys(FIRST_TOUCH).filter((k) => FORBIDDEN.test(k))).toEqual([]);
    expectTypeOf<FirstTouch>().toEqualTypeOf<{
      readonly first_channel: "instagram" | "tiktok" | "youtube" | "threads" | "kakao" | "search" | "other" | "direct";
      readonly first_creative: "a" | "b" | "c" | "none";
      readonly first_page: "app" | "note";
    }>();
  });

  it("AC-6 기기에서 읽은 값은 모두 목록 안일 때만 그 값만 돌려주고, 처음 페이지가 없던 값은 앱으로 읽는다", () => {
    const kept = { first_channel: "kakao", first_creative: "none", first_page: "note" };
    expect(parseFirstTouch({ ...kept, note: "x" })).toEqual(kept);
    expect(parseFirstTouch({ first_channel: "kakao", first_creative: "none" })).toEqual({ ...kept, first_page: "app" });
    expect(parseFirstTouch({ ...kept, first_page: "/ko/n/c01" })).toBeNull();
    expect(parseFirstTouch({ first_channel: "instagram" })).toBeNull();
    expect(parseFirstTouch(null)).toBeNull();
    expect(parseFirstTouch("instagram")).toBeNull();
  });

  it("AC-6 목록 밖 문자열을 고쳐 써 두면 어떤 것이든 버린다", () => {
    const listed = new Set<string>([...CHANNELS, ...CREATIVES, ...FIRST_PAGES]);
    fc.assert(
      fc.property(
        fc.string().filter((text) => !listed.has(text)),
        (text) => {
          expect(parseFirstTouch({ first_channel: text, first_creative: "a" })).toBeNull();
          expect(parseFirstTouch({ first_channel: "direct", first_creative: text })).toBeNull();
          expect(parseFirstTouch({ first_channel: "direct", first_creative: "a", first_page: text })).toBeNull();
        },
      ),
    );
  });
});

describe("공유 쪽지 AC-6 공유 쪽지 페이지 이벤트는 속성이 없다", () => {
  it("공유 쪽지 AC-6 어떤 쪽지인지 담지 않는다", () => {
    expect(EVENTS.note_page_viewed).toEqual({});
    expect(EVENTS.note_page_started).toEqual({});
  });
});
