import { messages } from "@fumineko/i18n";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { clock, lineKey, speechText } from "./yardText";

/** 화면이 useTranslations("yard")로 받는 것과 같은 번역기. 메시지 타입 선언만 달라 맞춰 준다 */
const yardT = (locale: keyof typeof messages) => createTranslator({ locale, messages: messages[locale], namespace: "yard" }) as unknown as Parameters<typeof clock>[0];
const name = () => "소바";

describe("마당 글 고르기", () => {
  it("시각은 12시간제로, 0시와 12시는 12로 쓰고 시간대를 붙인다", () => {
    const t = yardT("ko");
    expect(clock(t, new Date(2026, 11, 9, 0, 5))).toBe("밤 12:05");
    expect(clock(t, new Date(2026, 11, 9, 13, 30))).toBe("낮 1:30");
  });

  it("문장 자리가 셋을 넘으면 돌아서 고른다", () => {
    expect([0, 1, 2, 3, 4, 5].map(lineKey)).toEqual(["a", "b", "c", "a", "b", "c"]);
  });

  it.each(["ko", "en", "ja"] as const)("%s: 시간대와 계절 말은 자리마다 서로 다른 문장이 있다", (locale) => {
    const t = yardT(locale);
    for (const part of ["morning", "day", "evening", "night"] as const) {
      const lines = [0, 1, 2].map((index) => speechText(t, { key: "time", part, index }, name));
      expect(new Set(lines).size).toBe(3);
    }
    for (const season of ["spring", "summer", "autumn", "winter"] as const) {
      const lines = [0, 1, 2].map((index) => speechText(t, { key: "season", season, index }, name));
      expect(new Set(lines).size).toBe(3);
    }
  });
});
