import { widgetSnapshotSchema } from "@fumineko/contracts/widget";
import { emptyYard, WIDGET_DAYS, widgetDays, type Entry, type ReportData, type Segment, type YardState } from "@fumineko/domain";
import { LOCALES, messages, type Locale } from "@fumineko/i18n";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { widgetSnapshot, type WidgetDangol } from "./snapshot";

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

const OPENED: YardState = { ...emptyYard(), lastOpenedOn: "2026-12-08" };
const REGULAR: WidgetDangol = { regular: true, source: "store", until: null };

const build = (locale: Locale, data: ReportData = week(), name = "후미", newsOn = true, state: YardState = OPENED, dangol: WidgetDangol = REGULAR) =>
  widgetSnapshot({
    days: widgetDays(data, "2026-12-08"),
    locale,
    name,
    newsOn,
    // 12-02에 처음 만나 12-08은 7일째, 셋이 모이는 날이다
    yard: { state, firstMet: "2026-12-02", entries: data.entries },
    dangol,
    t: createTranslator({ locale, messages: messages[locale] }) as never,
  });

describe("위젯 자료 한 벌", () => {
  it("AC-11 세 언어 모두 계약 모양을 지키고 2주 치를 담는다", () => {
    for (const locale of LOCALES) {
      const snapshot = build(locale);
      expect(widgetSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.locale).toBe(locale);
      expect(snapshot.days).toHaveLength(WIDGET_DAYS);
    }
  });

  it("위젯 글에는 화면에서만 쓰는 일본어 줄바꿈 표시를 남기지 않는다", () => {
    const snapshot = build("ja");
    expect(snapshot.days[0]!.letter.body).toBeTruthy();
    expect(JSON.stringify(snapshot)).not.toContain("\u200b");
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

  it("AC-2 마당 집 간판 글은 앱 마당의 간판과 같은 글을 그 언어로 담는다", () => {
    expect((["ko", "en", "ja"] as const).map((l) => build(l).yard.home)).toEqual(["후미네", "Fumi's", "ふみの家"]);
  });

  it("FR-WIDGET-06 AC-2 AC-4 마당 무대는 시마다 하늘, 표정, 친구, 우표 색, 캡션 제목을 담는다", () => {
    const [today, tomorrow] = build("ko").days;
    expect(today!.yard).toMatchObject({ met: "만난 지 7일", metLong: "후미와 만난 지 7일", postmark: "12.8", theme: null });
    expect(today!.yard.slots.map((s) => [s.from, s.sky, s.face, s.friends.length, s.tone])).toEqual([
      [0, "night", "sleep", 0, "night"],
      [6, "morning", "good", 3, "yellow"],
      [11, "day", "sleep", 3, "yellow"],
      [17, "evening", "base", 3, "yellow"],
      [21, "night", "sleep", 0, "night"],
    ]);
    expect(today!.yard.slots.map((s) => s.title)).toEqual(["졸린 눈으로\n기다려요", "친구들이 모두\n놀러 왔어요", "친구들이 모두\n놀러 왔어요", "친구들이 모두\n놀러 왔어요", "졸린 눈으로\n기다려요"]);
    // 8일째는 포테 차례
    expect(tomorrow!.yard.slots[1]).toMatchObject({ friends: ["pote"], title: "포테가\n놀러 왔어요" });
  });

  it("FR-WIDGET-06 AC-3 AC-4 입힌 옷과 마당 테마를 싣고, 친구가 없는 때 제목은 테마의 날이다", () => {
    const [today] = build("ko", week(), "후미", true, { ...OPENED, wear: { head: "hat", neck: "greenScarf", yard: "snow" } }).days;
    expect(today!.yard).toMatchObject({ head: "hat", neck: "greenScarf", theme: "snow" });
    expect(today!.yard.slots[0]).toMatchObject({ tone: "winter", title: "눈 오는 날\n마당이에요" });
  });

  it("FR-WIDGET-06 AC-4 캡션 시각과 이름은 앱 언어로, 이름 받침에 맞춘다", () => {
    expect(build("ko").yard.hours[18]).toBe("저녁 6시");
    expect(build("ko").yard.hours[0]).toBe("밤 12시");
    expect(build("en").yard.hours[22]).toBe("Night 10:00");
    expect(build("ja").yard.hours[9]).toBe("朝9時");
    expect(build("ko", week(), "콩떡").days[0]!.yard.metLong).toBe("콩떡과 만난 지 7일");
    expect(build("en").days[0]!.yard.met).toBe("7 days together");
  });

  it("FR-WIDGET-06 AC-6 AC-7 단골 여부와 끝나는 시각, 잠긴 위젯 글을 담는다", () => {
    const until = new Date("2026-12-20T09:30:00Z");
    expect(build("ko", week(), "후미", true, OPENED, { regular: true, source: "account", until }).dangol).toEqual({ regular: true, source: "account", until: "2026-12-20T09:30:00.000Z" });
    expect(build("ko", week(), "후미", true, OPENED, { regular: false, source: "store", until }).dangol).toEqual({ regular: false, source: null, until: null });
    expect(build("ko").lock).toEqual({ yard: "후미네 마당", calendar: "감정 달력", letter: "후미의 편지", body: "단골 전용", action: "눌러서 단골 혜택 보기" });
  });

  it("AC-9 한 줄 기록 글은 어디에도 넣지 않는다", () => {
    expect(JSON.stringify(build("ko"))).not.toContain("비밀 한 줄");
  });

  it("서비스 문구에 가운뎃점을 쓰지 않는다", () => {
    for (const locale of LOCALES) expect(JSON.stringify(build(locale))).not.toContain("·");
  });
});
