import { describe, expect, it } from "vitest";
import type { WidgetStamp } from "@fumineko/domain";
import { WIDGET_SNAPSHOT_VERSION, widgetSnapshotSchema, type WidgetSnapshot } from "../src/widget";
import iosFixture from "./fixtures/widget-snapshot.json?raw";

const cell = (date: string, stamp: WidgetStamp, today = false) => ({ date, day: Number(date.slice(8)), weekday: "화", stamp, today });

/** 앱이 App Group에 쓰는 자료 한 벌의 예. iOS 위젯 확장의 XCTest도 같은 모양을 읽는다 */
const sampleSnapshot: WidgetSnapshot = {
  version: WIDGET_SNAPSHOT_VERSION,
  locale: "ko",
  dangol: { regular: true, source: "store", until: "2026-12-20T09:30:00.000Z" },
  yard: { label: "FUMI'S YARD", home: "후미네", hours: Array.from({ length: 24 }, (_, h) => `${h}시`) },
  lock: { yard: "후미네 마당", calendar: "감정 달력", letter: "후미의 편지", body: "단골 전용", action: "눌러서 단골 혜택 보기" },
  days: [
    {
      date: "2026-12-08",
      fumi: { state: "waiting", stamp: "frame", met: "만난 지 19일", status: "오늘 봉투를 기다려요", bubble: "천천히 해. 여기 있을게.", band: ["ribbon", "knit"] },
      week: {
        title: "이번 주",
        subtitle: "7일 중 6일 보냈어요",
        days: ["02", "03", "04", "05", "06", "07"].map((d) => cell(`2026-12-${d}`, "mood4")).concat(cell("2026-12-08", "frame", true)),
      },
      month: {
        title: "12월의 후미",
        subtitle: "편지 7통을 맡겼어요.",
        weekdays: ["일", "월", "화", "수", "목", "금", "토"],
        leadingBlanks: 2,
        days: Array.from({ length: 31 }, (_, i) => cell(`2026-12-${String(i + 1).padStart(2, "0")}`, i < 7 ? "mood4" : "frame", i === 7)),
      },
      letter: { date: "LETTER 12.8", body: "오늘 골목에 빵 굽는 냄새가 가득했어.", sign: "후미가", off: false },
      yard: {
        met: "만난 지 9일",
        metLong: "후미와 만난 지 9일",
        postmark: "12.8",
        head: "hat",
        theme: "snow",
        slots: [
          { from: 0, sky: "night", face: "sleep", friends: [], tone: "winter", title: "눈 오는 날" },
          { from: 6, sky: "morning", face: "good", friends: ["pote"], tone: "winter", title: "포테가 놀러 왔어요" },
        ],
      },
    },
  ],
};

describe("위젯 자료 모양", () => {
  it("AC-11 앱이 쓰는 한 벌을 그대로 읽는다", () => {
    expect(widgetSnapshotSchema.parse(sampleSnapshot)).toEqual(sampleSnapshot);
  });

  it("버전이 다르면 읽지 않는다", () => {
    expect(widgetSnapshotSchema.safeParse({ ...sampleSnapshot, version: WIDGET_SNAPSHOT_VERSION + 1 }).success).toBe(false);
  });

  it("AC-3 최근 7일은 꼭 일곱 칸이다", () => {
    const day = sampleSnapshot.days[0]!;
    const short = { ...day, week: { ...day.week, days: day.week.days.slice(1) } };
    expect(widgetSnapshotSchema.safeParse({ ...sampleSnapshot, days: [short] }).success).toBe(false);
  });

  it("AC-5 모르는 우표 종류는 받지 않는다", () => {
    const day = sampleSnapshot.days[0]!;
    const odd = { ...day, fumi: { ...day.fumi, stamp: "star" } };
    expect(widgetSnapshotSchema.safeParse({ ...sampleSnapshot, days: [odd] }).success).toBe(false);
  });

  it("AC-12 날이 하나도 없는 자료는 받지 않는다", () => {
    expect(widgetSnapshotSchema.safeParse({ ...sampleSnapshot, days: [] }).success).toBe(false);
  });

  it("AC-9 한 줄 기록 글을 담을 칸이 없다", () => {
    const day = sampleSnapshot.days[0]!;
    const parsed = widgetSnapshotSchema.parse({ ...sampleSnapshot, days: [{ ...day, note: "비밀" }] });
    expect(JSON.stringify(parsed)).not.toContain("비밀");
  });

  it("FR-WIDGET-06 AC-8 마당 자료는 아는 표정, 친구, 하늘만 받고 시각 글은 꼭 스물넷이다", () => {
    const day = sampleSnapshot.days[0]!;
    const odd = (slot: object) => ({ ...sampleSnapshot, days: [{ ...day, yard: { ...day.yard, slots: [{ ...day.yard.slots[0]!, ...slot }] } }] });
    expect(widgetSnapshotSchema.safeParse(odd({ face: "wink" })).success).toBe(false);
    expect(widgetSnapshotSchema.safeParse(odd({ friends: ["momo"] })).success).toBe(false);
    expect(widgetSnapshotSchema.safeParse(odd({ sky: "dawn" })).success).toBe(false);
    expect(widgetSnapshotSchema.safeParse(odd({ from: 24 })).success).toBe(false);
    expect(widgetSnapshotSchema.safeParse({ ...sampleSnapshot, yard: { ...sampleSnapshot.yard, hours: ["0시"] } }).success).toBe(false);
  });

  it("FR-WIDGET-06 AC-8 단골 여부 없는 자료(예전 판)는 받지 않는다", () => {
    const { dangol: _dangol, ...old } = sampleSnapshot;
    expect(widgetSnapshotSchema.safeParse({ ...old, version: 1 }).success).toBe(false);
    expect(widgetSnapshotSchema.safeParse(old).success).toBe(false);
  });

  it("Android 위젯 AC-7 단골이 무엇으로 열렸는지 스토어, 계정, 없음 셋만 받는다", () => {
    const withSource = (source: unknown) => widgetSnapshotSchema.safeParse({ ...sampleSnapshot, dangol: { ...sampleSnapshot.dangol, source } }).success;
    expect([withSource("store"), withSource("account"), withSource(null)]).toEqual([true, true, true]);
    expect(withSource("friend")).toBe(false);
  });

  it("Android 위젯 AC-11 iOS 위젯이 읽는 자료 버전은 그대로다", () => {
    expect(WIDGET_SNAPSHOT_VERSION).toBe(3);
  });

  it("AC-7 iOS 위젯 XCTest가 읽는 2주 치 예시도 이 모양을 지킨다", () => {
    const parsed = widgetSnapshotSchema.parse(JSON.parse(iosFixture));
    expect(parsed.days).toHaveLength(14);
    // 자정 넘김과 달 바뀜을 함께 보도록 11월 말에서 12월로 넘어간다
    expect(parsed.days.map((d) => d.month.title)).toContain("11월의 후미");
    expect(parsed.days.at(-1)!.month.title).toBe("12월의 후미");
  });
});
