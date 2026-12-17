import { WIDGET_SNAPSHOT_VERSION, type WidgetSnapshot, type WidgetSnapshotCell, type WidgetSnapshotDay, type WidgetSnapshotYardSlot } from "@fumineko/contracts/widget";
import {
  addDays,
  dayPart,
  localDateToDate,
  weekRange,
  widgetYardDay,
  type Entry,
  type LocalDate,
  type WidgetCell,
  type WidgetDay,
  type WidgetYardSlot,
  type YardState,
  type YardTheme,
} from "@fumineko/domain";
import { withoutBreakMarks, type Locale } from "@fumineko/i18n/locales";
import type { useTranslations } from "next-intl";
import { endsWithConsonant } from "@/shared/lib/koParticle";
import { POSE_FACE } from "@/entities/pet/poseFace";

type Translate = ReturnType<typeof useTranslations<never>>;

const STATUS = { waiting: "widget.waiting", sent: "widget.sent", rested: "today.change.rest" } as const;

/** 마당 위젯이 그리는 마당. 지금 마당 상태, 후미와 처음 만난 날, 봉투들 */
export interface WidgetYardInput {
  state: YardState;
  firstMet: LocalDate | null;
  entries: readonly Entry[];
}

/** 단골인가와 무엇으로 열렸는가(스토어 구매, 계정 기록), 갱신하지 않는 단골이 끝나는 시각(갱신되거나 평생이면 null) */
export interface WidgetDangol {
  regular: boolean;
  source: "store" | "account" | null;
  until: Date | null;
}

const final = (word: string) => (endsWithConsonant(word) ? "consonant" : "other");

/** 마당 캡션 제목. 친구가 있으면 그 친구(셋이면 모두), 없고 테마가 있으면 테마의 날, 그 밖에는 그 시각 후미가 하는 일이다 */
function yardTitle(t: Translate, slot: WidgetYardSlot, theme: YardTheme | null): string {
  const [first] = slot.friends;
  if (slot.friends.length > 1) return t("widget.yard.title.all");
  if (first) {
    const friend = t(`character.${first}`);
    return t("widget.yard.title.friend", { friend, final: final(friend) });
  }
  if (theme) return t(`widget.yard.title.${theme}`);
  if (slot.pose === "sleep") return t("widget.yard.title.sleep");
  return t(`widget.yard.title.${slot.part}`);
}

/**
 * 도메인이 정한 날마다의 사실을 앱이 고른 언어의 글로 풀어 위젯 자료 한 벌로 묶는다.
 * 날짜와 요일은 기기 시간대의 정오로 바꿔 Intl로 쓴다(화면과 같은 꼴). 한 줄 기록 글은 넣지 않는다.
 * 편지 본문은 앱 우체통처럼 소식을 받는 사람에게만 그날 소식이다
 */
export function widgetSnapshot({
  days,
  locale,
  t,
  name,
  newsOn,
  yard,
  dangol,
}: {
  days: readonly WidgetDay[];
  locale: Locale;
  t: Translate;
  name: string;
  newsOn: boolean;
  yard: WidgetYardInput;
  dangol: WidgetDangol;
}): WidgetSnapshot {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const monthName = new Intl.DateTimeFormat(locale, { month: "long" });
  const short = (date: LocalDate) => weekday.format(localDateToDate(date));
  // 요일 머리는 일요일부터다. 아무 주의 일요일에서 이레를 세어 그 언어의 짧은 요일로 쓴다
  const sunday = weekRange(days[0]?.date ?? "2026-12-06").start;
  const weekdays = Array.from({ length: 7 }, (_, i) => short(addDays(sunday, i)));
  const sign = t("report.sign", { name, final: endsWithConsonant(name) ? "consonant" : "other" });

  const cell = (c: WidgetCell, today: LocalDate): WidgetSnapshotCell => ({ date: c.date, day: Number(c.date.slice(8)), weekday: short(c.date), stamp: c.stamp, today: c.date === today });

  // 0시부터 23시까지 캡션 시각 글. 12시간제 시에 그 시의 시간대를 붙인다("저녁 6시")
  const hours = Array.from({ length: 24 }, (_, hour) => t("widget.yard.hour", { part: t(`yard.part.${dayPart(hour)}`), hour: hour % 12 || 12 }));
  const yardDay = (date: LocalDate): WidgetSnapshotDay["yard"] => {
    const day = widgetYardDay(yard, date);
    return {
      met: t("widget.met", { n: day.metDay }),
      metLong: t("widget.yard.metLong", { n: day.metDay, name, final: final(name) }),
      postmark: `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`,
      ...day.wear,
      theme: day.theme,
      slots: day.slots.map(
        (slot): WidgetSnapshotYardSlot => ({ from: slot.from, sky: slot.part, face: POSE_FACE[slot.pose], friends: slot.friends, tone: slot.tone, title: yardTitle(t, slot, day.theme) }),
      ),
    };
  };

  return {
    version: WIDGET_SNAPSHOT_VERSION,
    locale,
    dangol: { regular: dangol.regular, source: dangol.regular ? dangol.source : null, until: dangol.regular && dangol.until ? dangol.until.toISOString() : null },
    yard: { label: t("widget.yard.label"), home: t("yard.stage.home"), hours },
    lock: {
      yard: t("widget.gallery.yardName"),
      calendar: t("widget.gallery.calendarName"),
      letter: t("widget.gallery.letterName"),
      body: t("widget.lock.body"),
      action: t("widget.lock.action"),
    },
    days: days.map(
      (day): WidgetSnapshotDay => ({
        date: day.date,
        fumi: {
          state: day.fumi,
          stamp: day.todayStamp,
          met: t("widget.met", { n: day.metDay }),
          status: t(STATUS[day.fumi]),
          bubble: withoutBreakMarks(t(`today.bubble.${day.bubble}`)),
          band: day.band,
        },
        week: { title: t("widget.weekTitle"), subtitle: t("widget.weekSent", { count: day.weekSentDays }), days: day.week.map((c) => cell(c, day.date)) },
        month: {
          title: t("report.monthName", { month: monthName.format(localDateToDate(day.month.start)), name }),
          subtitle: t("report.letters", { n: day.month.letters }),
          weekdays,
          leadingBlanks: day.month.leadingBlanks,
          days: day.month.days.map((c) => cell(c, day.date)),
        },
        letter: {
          date: t("widget.letterDate", { month: Number(day.date.slice(5, 7)), day: Number(day.date.slice(8)) }),
          // 소식을 끈 사람에게는 소식을 보이지 않는다(앱 우체통과 같다)
          body: newsOn ? withoutBreakMarks(t(`news.items.${day.newsId}`)) : t("widget.newsOff", { name }),
          sign,
          off: !newsOn,
        },
        yard: yardDay(day.date),
      }),
    ),
  };
}
