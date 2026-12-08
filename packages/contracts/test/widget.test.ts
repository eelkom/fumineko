import { describe, expect, it } from "vitest";
import type { WidgetStamp } from "@fumineko/domain";
import { WIDGET_SNAPSHOT_VERSION, widgetSnapshotSchema, type WidgetSnapshot } from "../src/widget";
import iosFixture from "./fixtures/widget-snapshot.json?raw";

const cell = (date: string, stamp: WidgetStamp, today = false) => ({ date, day: Number(date.slice(8)), weekday: "화", stamp, today });

/** 앱이 App Group에 쓰는 자료 한 벌의 예. iOS 위젯 확장의 XCTest도 같은 모양을 읽는다 */
const sampleSnapshot: WidgetSnapshot = {
  version: WIDGET_SNAPSHOT_VERSION,
  locale: "ko",
  days: [
    {
      date: "2026-12-08",
      fumi: { state: "waiting", stamp: "frame", length: "허리 95cm", status: "오늘 봉투를 기다려요", bubble: "천천히 해. 여기 있을게.", band: ["ribbon", "knit"] },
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

  it("AC-7 iOS 위젯 XCTest가 읽는 2주 치 예시도 이 모양을 지킨다", () => {
    const parsed = widgetSnapshotSchema.parse(JSON.parse(iosFixture));
    expect(parsed.days).toHaveLength(14);
    // 자정 넘김과 달 바뀜을 함께 보도록 11월 말에서 12월로 넘어간다
    expect(parsed.days.map((d) => d.month.title)).toContain("11월의 후미");
    expect(parsed.days.at(-1)!.month.title).toBe("12월의 후미");
  });
});
