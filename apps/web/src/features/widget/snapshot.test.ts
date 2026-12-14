import { widgetSnapshotSchema } from "@fumineko/contracts/widget";
import { WIDGET_DAYS, widgetDays, type Entry, type ReportData, type Segment } from "@fumineko/domain";
import { LOCALES, messages, type Locale } from "@fumineko/i18n";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { widgetSnapshot } from "./snapshot";

const meta = (n: number) => ({ id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" });

/** 12월 2일부터 7일까지 날마다 좋음을 보낸 사람. 7일에는 한 줄도 적었다 */
function week(): ReportData {
  const entries: Entry[] = [];
  const segments: Segment[] = [{ ...meta(99), source: "gift", patternId: "ribbon", rarity: "common", earnedLocalDate: "2026-12-02" }];
  for (let d = 2; d <= 7; d++) {
    const date = `2026-12-0${d}`;
    const e: Entry = { ...meta(d), localDate: date, mood: 4, ...(d === 7 ? { note: "비밀 한 줄" } : {}) };
    entries.push(e);
    segments.push({ ...meta(d + 10), source: "daily_entry", patternId: "knit", rarity: "common", earnedLocalDate: date, refId: e.id });
  }
  return { entries, segments, timers: [] };
}

const build = (locale: Locale, data: ReportData = week(), name = "후미", newsOn = true) =>
  widgetSnapshot({ days: widgetDays(data, "2026-12-08"), locale, name, newsOn, t: createTranslator({ locale, messages: messages[locale] }) as never });

describe("위젯 자료 한 벌", () => {
  it("AC-11 세 언어 모두 계약 모양을 지키고 2주 치를 담는다", () => {
    for (const locale of LOCALES) {
      const snapshot = build(locale);
      expect(widgetSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.locale).toBe(locale);
      expect(snapshot.days).toHaveLength(WIDGET_DAYS);
    }
  });

  it("AC-1 AC-2 후미 위젯 글은 앱이 고른 언어로 풀어 쓴다", () => {
    const [today] = build("ko").days;
    expect(today!.fumi).toMatchObject({ state: "waiting", stamp: "frame", met: "만난 지 7일", status: "오늘 봉투를 기다려요", bubble: "천천히 해. 여기 있을게." });
  });

  it("AC-1 후미와 만난 지 N일은 첫 마디가 생긴 날부터 세어 세 언어로 쓰고, 연속 일수는 없다", () => {
    // 첫 마디는 12월 2일, 오늘은 12월 8일
    expect(build("ko").days.slice(0, 2).map((d) => d.fumi.met)).toEqual(["만난 지 7일", "만난 지 8일"]);
    expect(build("en").days[0]!.fumi.met).toBe("7 days together");
    expect(build("ja").days[0]!.fumi.met).toBe("出会って7日");
    expect(build("ko", { entries: [], segments: [], timers: [] }).days[0]!.fumi.met).toBe("만난 지 1일");
    expect(JSON.stringify(build("ko"))).not.toMatch(/연속|streak/i);
  });

  it("AC-1 쉰 날은 앱의 쉬는 날 문구다", () => {
    const [today] = build("ko", { ...week(), restedOn: "2026-12-08" }).days;
    expect(today!.fumi).toMatchObject({ state: "rested", stamp: "rest", status: "오늘은 쉬어 가요" });
  });

  it("AC-3 최근 7일은 제목, 보낸 날 수, 요일과 오늘 표시를 담는다", () => {
    const [today] = build("ko").days;
    expect(today!.week.title).toBe("이번 주");
    expect(today!.week.subtitle).toBe("7일 중 6일 보냈어요");
    expect(today!.week.days.map((d) => d.weekday)).toEqual(["수", "목", "금", "토", "일", "월", "화"]);
    expect(today!.week.days.filter((d) => d.today).map((d) => d.date)).toEqual(["2026-12-08"]);
  });

  it("AC-4 이번 달은 돌아보기 월간과 같은 제목과 맡긴 편지 수, 일요일부터의 요일 머리다", () => {
    const [today] = build("ko").days;
    expect(today!.month).toMatchObject({ title: "12월의 후미", subtitle: "편지 6통을 맡겼어요.", weekdays: ["일", "월", "화", "수", "목", "금", "토"], leadingBlanks: 2 });
    expect(build("en").days[0]!.month.weekdays[0]).toBe("Sun");
    expect(build("ko", { entries: [], segments: [], timers: [] }).days[0]!.month.subtitle).toBe("아직 맡긴 편지가 없어요.");
  });

  it("AC-6 편지는 그날 소식, 날짜, 받침에 맞춘 서명이다", () => {
    const days = build("ko").days;
    // 2026-12-08은 소식 n32 날이다(newsFor)
    expect(days[0]!.letter).toEqual({ date: "LETTER 12.8", body: messages.ko.news.items.n32, sign: "후미가", off: false });
    expect(days[1]!.letter.date).toBe("LETTER 12.9");
    expect(build("ko", week(), "콩떡").days[0]!.letter.sign).toBe("콩떡이가");
  });

  it("AC-6 소식을 끈 사람에게는 그날 소식 대신 소식을 받으면 편지가 온다는 한 줄이다", () => {
    const letter = build("ko", week(), "후미", false).days[0]!.letter;
    expect(letter).toEqual({ date: "LETTER 12.8", body: "후미의 소식을 받으면 날마다 편지가 와요", sign: "후미가", off: true });
  });

  it("AC-9 한 줄 기록 글은 어디에도 넣지 않는다", () => {
    expect(JSON.stringify(build("ko"))).not.toContain("비밀 한 줄");
  });

  it("서비스 문구에 가운뎃점을 쓰지 않는다", () => {
    for (const locale of LOCALES) expect(JSON.stringify(build(locale))).not.toContain("·");
  });
});
