import { WIDGET_SNAPSHOT_VERSION, type WidgetSnapshot, type WidgetSnapshotCell, type WidgetSnapshotDay } from "@fumineko/contracts/widget";
import { addDays, localDateToDate, weekRange, type LocalDate, type WidgetCell, type WidgetDay } from "@fumineko/domain";
import type { Locale } from "@fumineko/i18n/locales";
import type { useTranslations } from "next-intl";
import { formatLength } from "@/shared/lib/formatLength";
import { endsWithConsonant } from "@/shared/lib/koParticle";

type Translate = ReturnType<typeof useTranslations<never>>;

const STATUS = { waiting: "widget.waiting", sent: "widget.sent", rested: "today.change.rest" } as const;

/**
 * 도메인이 정한 날마다의 사실을 앱이 고른 언어의 글로 풀어 위젯 자료 한 벌로 묶는다.
 * 날짜와 요일은 기기 시간대의 정오로 바꿔 Intl로 쓴다(화면과 같은 꼴). 한 줄 기록 글은 넣지 않는다.
 * 편지 본문은 앱 우체통처럼 소식을 받는 사람에게만 그날 소식이다
 */
export function widgetSnapshot({ days, locale, t, name, newsOn }: { days: readonly WidgetDay[]; locale: Locale; t: Translate; name: string; newsOn: boolean }): WidgetSnapshot {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const monthName = new Intl.DateTimeFormat(locale, { month: "long" });
  const short = (date: LocalDate) => weekday.format(localDateToDate(date));
  // 요일 머리는 일요일부터다. 아무 주의 일요일에서 이레를 세어 그 언어의 짧은 요일로 쓴다
  const sunday = weekRange(days[0]?.date ?? "2026-12-06").start;
  const weekdays = Array.from({ length: 7 }, (_, i) => short(addDays(sunday, i)));
  const sign = t("report.sign", { name, final: endsWithConsonant(name) ? "consonant" : "other" });

  const cell = (c: WidgetCell, today: LocalDate): WidgetSnapshotCell => ({ date: c.date, day: Number(c.date.slice(8)), weekday: short(c.date), stamp: c.stamp, today: c.date === today });

  return {
    version: WIDGET_SNAPSHOT_VERSION,
    locale,
    days: days.map(
      (day): WidgetSnapshotDay => ({
        date: day.date,
        fumi: {
          state: day.fumi,
          stamp: day.todayStamp,
          length: t("today.length", { length: formatLength(day.lengthCm, locale) }),
          status: t(STATUS[day.fumi]),
          bubble: t(`today.bubble.${day.bubble}`),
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
          body: newsOn ? t(`news.items.${day.newsId}`) : t("widget.newsOff", { name }),
          sign,
          off: !newsOn,
        },
      }),
    ),
  };
}
