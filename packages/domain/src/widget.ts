import { DAY_PART_START, FRIEND_HOME_HOUR } from "./constants";
import { orderSegments } from "./growth";
import { addDays, type LocalDate } from "./localDate";
import { newsFor, type NewsId } from "./news";
import { latestEntryByDate } from "./note";
import { dayCells, monthlyReport, type DayCell, type ReportData } from "./report";
import type { Entry, PatternId, YardState } from "./schema";
import { firstMetOn } from "./together";
import { dayPart, metDay, yardVisitors, type DayPart, type FriendId } from "./yard";
import { fumiPose, type FumiPose } from "./yardView";
import { shownWear, type Wear, type YardTheme } from "./yardWear";

/** 앱이 한 번에 미리 계산해 위젯에 넘기는 날 수. 그 뒤로 앱을 열지 않으면 위젯은 마지막 날 모습에 머문다 */
export const WIDGET_DAYS = 14;
/** 중간 후미 위젯의 허리에 그리는 마디 수(머리 쪽부터) */
export const WIDGET_BAND_SEGMENTS = 12;
/** 감정 달력 중간 위젯의 날 수. 오늘로 끝난다 */
const WEEK_DAYS = 7;

/**
 * 위젯 칸 하나의 우표. 기록한 날은 그 기분 우표, 기록하지 않은 지난 날과 쉰 날은 달 우표,
 * 아직 기록하지 않은 오늘과 오지 않은 날은 빈 우표 틀, 후미가 오기 전 날은 우표 없이 날짜만 둔다
 */
export const WIDGET_STAMPS = ["mood1", "mood2", "mood3", "mood4", "mood5", "rest", "frame", "blank"] as const;
export type WidgetStamp = (typeof WIDGET_STAMPS)[number];

/** 후미 위젯의 오늘. 보내기 전, 보낸 뒤, 쉰 날 */
export type WidgetFumi = "waiting" | "sent" | "rested";

/** 오늘 화면 말풍선. 보낸 봉투가 없으면 인사, 오늘 보내기 전과 뒤는 다른 한 줄이다 */
export type TodayBubble = "welcome" | "before" | "after";

export function todayBubble({ sent, sentToday }: { sent: boolean; sentToday: boolean }): TodayBubble {
  if (!sent) return "welcome";
  return sentToday ? "after" : "before";
}

export type WidgetCell = { date: LocalDate; stamp: WidgetStamp };

/** 위젯이 그날 하루 동안 보이는 사실. 문구는 담지 않고, 앱이 고른 언어로 풀어 넘긴다 */
export interface WidgetDay {
  date: LocalDate;
  fumi: WidgetFumi;
  /** 작은 후미 위젯 오른쪽 위 우표 */
  todayStamp: WidgetStamp;
  bubble: TodayBubble;
  /** 후미와 만난 지 N일(후미 탭 숫자 칸과 같은 값) */
  metDay: number;
  /** 허리 우표 무늬. 엉덩이 쪽이 앞, 머리 쪽이 뒤다 */
  band: PatternId[];
  /** 그날로 끝나는 7일 */
  week: WidgetCell[];
  /** 7일 가운데 실제로 봉투를 보낸 날 수(예시 제외) */
  weekSentDays: number;
  /** 그날이 든 달 */
  month: { start: LocalDate; leadingBlanks: number; days: WidgetCell[]; letters: number };
  /** 그날 우체통에 오는 후미의 소식(편지 위젯 본문) */
  newsId: NewsId;
}

export function widgetStamp(cell: DayCell): WidgetStamp {
  switch (cell.state) {
    case "recorded":
      return `mood${cell.mood}`;
    case "rested":
      return "rest";
    case "before":
      return "blank";
    case "today":
    case "future":
      return "frame";
  }
}

const toCell = (cell: DayCell): WidgetCell => ({ date: cell.date, stamp: widgetStamp(cell) });

/**
 * 오늘부터 count일 동안 위젯이 날마다 보일 자료. 날마다 그날을 오늘로 놓고 앱과 같은 칸 규칙(dayCells)을 쓴다.
 * 앞날에는 기록이 없으므로 그날은 보내기 전이고, 그 사이 기록하지 않고 지나간 날은 달 우표가 된다.
 * 예시 기록과 예시 마디는 만난 날, 우표, 날 수에서 모두 뺀다
 */
export function widgetDays(data: ReportData, today: LocalDate, count: number = WIDGET_DAYS): WidgetDay[] {
  const real = latestEntryByDate(data.entries);
  const sent = real.size > 0;
  const realSegments = data.segments.filter((s) => !s.isSample);
  const firstMet = firstMetOn(data.segments);
  const band = orderSegments(realSegments)
    .slice(-WIDGET_BAND_SEGMENTS)
    .map((s) => s.patternId);

  return Array.from({ length: count }, (_, i): WidgetDay => {
    const date = addDays(today, i);
    const weekDates = Array.from({ length: WEEK_DAYS }, (_, j) => addDays(date, j - (WEEK_DAYS - 1)));
    const week = dayCells(weekDates, data, date);
    const self = week.at(-1)!;
    const fumi: WidgetFumi = self.state === "recorded" ? "sent" : self.state === "rested" ? "rested" : "waiting";
    // 달력 칸도 그날을 오늘로 놓고 정한다. 같은 달이어도 지나간 날은 빈 틀에서 달 우표로 바뀐다
    const report = monthlyReport(data, date);
    return {
      date,
      fumi,
      todayStamp: widgetStamp(self),
      bubble: todayBubble({ sent, sentToday: fumi === "sent" }),
      metDay: metDay(firstMet, date),
      band,
      week: week.map(toCell),
      weekSentDays: week.filter((c) => c.state === "recorded").length,
      month: { start: report.start, leadingBlanks: report.leadingBlanks, days: report.days.map(toCell), letters: report.recordedDays },
      newsId: newsFor(date),
    };
  });
}


/** 마당 위젯 무대가 바뀌는 시(0~23). 하루의 시작, 시간대가 바뀌는 때, 친구가 집에 가는 때다. 위젯은 이 사이에서 같은 무대를 그린다 */
export const WIDGET_YARD_HOURS: readonly number[] = [...new Set([0, ...Object.values(DAY_PART_START), FRIEND_HOME_HOUR])].sort((a, b) => a - b);

/** 마당 위젯 캡션 우표 색. 눈 오는 마당 하늘색, 벚꽃 마당 분홍, 테마 없는 밤 남색, 그 밖 노랑 */
export const WIDGET_TONES = ["yellow", "winter", "night", "blossom"] as const;
export type WidgetTone = (typeof WIDGET_TONES)[number];

/** 마당 위젯이 from시부터 다음 칸 앞까지 그리는 무대 */
export interface WidgetYardSlot {
  from: number;
  part: DayPart;
  pose: FumiPose;
  friends: FriendId[];
  tone: WidgetTone;
}

/** 마당 위젯이 그날 하루 동안 보이는 사실 */
export interface WidgetYardDay {
  /** 그날이 후미와 만난 지 며칠째인가 */
  metDay: number;
  wear: Pick<Wear, "head" | "neck">;
  theme: YardTheme | null;
  /** WIDGET_YARD_HOURS마다 하나, from 순서 */
  slots: WidgetYardSlot[];
}

const toneOf = (theme: YardTheme | null, part: DayPart): WidgetTone => {
  if (theme === "snow") return "winter";
  if (theme === "blossom") return "blossom";
  return part === "night" ? "night" : "yellow";
};

/** 그날 그 시의 기기 로컬 시각 */
const atHour = (date: LocalDate, hour: number): Date => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour);
};

/**
 * 마당 위젯의 하루. 단골 마당과 같은 규칙(그날 차례 친구, 시간대 자세, 불 끈 밤, 시무룩)을 무대가 바뀌는 시마다 미리 정한다.
 * 마당 위젯은 단골만 쓰므로 단골 마당으로 셈하고, 입힌 옷과 테마도 다 싣는다. 앞날은 마당 상태를 지금 그대로 두고 그날 봉투는 보내기 전이다
 */
export function widgetYardDay(yard: { state: YardState; firstMet: LocalDate | null; entries: readonly Entry[] }, date: LocalDate): WidgetYardDay {
  const day = metDay(yard.firstMet, date);
  const { head, neck, yard: theme } = shownWear(yard.state, true);
  const slots = WIDGET_YARD_HOURS.map((from): WidgetYardSlot => {
    const part = dayPart(from);
    const now = atHour(date, from);
    return {
      from,
      part,
      pose: fumiPose({ ...yard, now, regular: true }),
      friends: yardVisitors({ metDay: day, regular: true, hour: from }),
      tone: toneOf(theme ?? null, part),
    };
  });
  return { metDay: day, wear: { ...(head ? { head } : {}), ...(neck ? { neck } : {}) }, theme: theme ?? null, slots };
}
