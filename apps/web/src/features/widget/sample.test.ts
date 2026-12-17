import { widgetSnapshotSchema } from "@fumineko/contracts/widget";
import { emptyYard, MOOD_PATTERNS, widgetDays, type Entry, type ReportData, type Segment } from "@fumineko/domain";
import { LOCALES, messages, type Locale } from "@fumineko/i18n";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { widgetSnapshot } from "./snapshot";

const DAY = "2026-12-08";
const FIRST_MET = "2026-11-29";
/** 12월 1일부터의 기분. 없는 날은 쉼 우표로 남는다 */
const MOODS = { "2026-12-01": 4, "2026-12-02": 4, "2026-12-03": 3, "2026-12-05": 5, "2026-12-07": 2, "2026-12-08": 3 } as const;

const meta = (n: number) => ({ id: `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" });

function sampleData(): ReportData {
  const entries: Entry[] = Object.entries(MOODS).map(([localDate, mood], i) => ({ ...meta(i + 1), localDate, mood }));
  const gift: Segment = { ...meta(99), source: "gift", patternId: "ribbon", rarity: "common", earnedLocalDate: FIRST_MET };
  // 봉투마다 그 기분 우표 마디가 붙는다
  const segments = entries.map((entry, i): Segment => ({ ...meta(i + 50), source: "daily_entry", patternId: MOOD_PATTERNS[entry.mood], rarity: "common", earnedLocalDate: entry.localDate, refId: entry.id }));
  return { entries, segments: [gift, ...segments], timers: [] };
}

/** 단골 위젯의 예시. 앱이 쓰는 위젯 자료와 같은 함수로 만든 하루치다 */
function sample(locale: Locale) {
  const data = sampleData();
  return widgetSnapshot({
    days: widgetDays(data, DAY).slice(0, 1),
    locale,
    name: messages[locale].character.fumi,
    newsOn: true,
    yard: { state: { ...emptyYard(), lastOpenedOn: DAY }, firstMet: FIRST_MET, entries: data.entries },
    dangol: { regular: true, source: "store", until: null },
    t: createTranslator({ locale, messages: messages[locale] }) as never,
  });
}

/**
 * 앱 위젯이 싣는 예시 파일(`packages/contracts/samples`)은 여기서 만든다. 문구나 자료 모양이 바뀌어 어긋나면 실패하고,
 * `pnpm --filter @fumineko/web exec vitest run src/features/widget/sample.test.ts -u`로 다시 만든다
 */
describe("단골 위젯 예시", () => {
  it.each(LOCALES)("AC-4 %s 예시 파일이 앱이 만드는 위젯 자료와 같다", async (locale) => {
    const made = sample(locale);
    expect(widgetSnapshotSchema.parse(made)).toEqual(made);
    await expect(`${JSON.stringify(made, null, 2)}\n`).toMatchFileSnapshot(`../../../../../packages/contracts/samples/widget-sample.${locale}.json`);
  });

  it("AC-4 예시는 시안의 저녁 마당(소바), 이번 주 다섯 통, 이달 여섯 통이다", () => {
    const [day] = sample("ko").days;
    const evening = day!.yard.slots.filter((slot) => slot.from <= 18).at(-1);
    expect(evening).toMatchObject({ sky: "evening", friends: ["soba"], title: "소바가\n놀러 왔어요" });
    expect(day!.week.subtitle).toBe("7일 중 5일 보냈어요");
    expect(day!.month.subtitle).toBe("편지 6통을 맡겼어요.");
    expect(day!.fumi.band.slice(-5)).toEqual(["knit", "stripe", "hearts", "dots", "stripe"]);
  });
});
