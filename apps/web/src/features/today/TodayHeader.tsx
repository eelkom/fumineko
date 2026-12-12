"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { localDateToDate, type LocalDate, type Mood } from "@fumineko/domain";
import { useRestedOn } from "@/store/useRestToday";
import { useAppStore } from "@/store/AppStoreProvider";
import { Stamp } from "@/entities/stamp/Stamp";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { isAppBuild } from "@/platform/buildTarget";
import { LanguageButton } from "@/shared/ui/language/LanguageButton";
import { TopBar } from "@/shared/ui/TopBar";
import { useTodayLabel } from "@/store/useTodayLabel";
import { lastSevenDays } from "./selectors";
import styles from "./Today.module.css";

/**
 * 오늘 화면 머리(워드마크, 날짜, 웹 언어 버튼)와 최근 7일 날짜 띠. 기록한 날을 누르면 그날 시트가 열린다.
 * 띠 아래 한 줄은 7일 중 봉투를 보낸 날 수를 말하고, 하루도 없으면 숨는다(빠진 날을 세지 않는다).
 * 어제 칸이 쉼 우표면 그 한 줄 대신 어제는 쉼 우표를 붙여 뒀다고 말한다.
 */
export function TodayHeader({ onOpenDay }: { onOpenDay: (date: LocalDate) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const todayLabel = useTodayLabel();
  const today = useAppStore((s) => s.today);
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const restedOn = useRestedOn();
  const name = useCharacterName();
  const days = useMemo(() => lastSevenDays({ entries, segments, timers, ...(restedOn ? { restedOn } : {}) }, today), [entries, segments, timers, restedOn, today]);

  const sum = weekSummary(days);

  /** 띠 아래 한 줄. 어제가 쉼 우표면 어제 이야기, 아니면 보낸 날 수, 둘 다 아니면 없다 */
  function weekSummary(week: typeof days): string | null {
    // 띠는 오늘로 끝나므로 끝에서 두 번째 칸이 어제다
    if (week.at(-2)?.rested === true) return t("today.yesterdayRested");
    const sent = week.filter((d) => d.sent).length;
    if (sent > 0) return t("today.weekSent", { count: sent, name });
    return null;
  }

  return (
    <>
      {/* 앱은 언어를 설정의 언어 행에서만 바꾸고, 머리 언어 버튼은 웹에만 둔다 */}
      <TopBar title={todayLabel} action={isAppBuild ? undefined : <LanguageButton />} />
      <ol className={sum !== null ? styles.weekWithSum : styles.week} aria-label={t("today.week")}>
        {days.map(({ date, mood, rested }) => {
          const d = localDateToDate(date);
          const state = mood ? t(`mood.${mood}`) : rested ? t("report.state.rested") : null;
          const label = [format.dateTime(d, { month: "long", day: "numeric", weekday: "short" }), state].filter(Boolean).join(", ");
          const weekday = format.dateTime(d, { weekday: "narrow" });
          return (
            <li key={date} className={date === today ? styles.dayToday : styles.day} aria-current={date === today ? "date" : undefined}>
              {mood ? (
                <button type="button" className={styles.dayButton} aria-haspopup="dialog" onClick={() => onOpenDay(date)}>
                  <DayFace label={label} weekday={weekday} day={d.getDate()} mood={mood} />
                </button>
              ) : (
                <DayFace label={label} weekday={weekday} day={d.getDate()} rested={rested} today={date === today} />
              )}
            </li>
          );
        })}
      </ol>
      {sum !== null && <p className={styles.weekSent}>{sum}</p>}
    </>
  );
}

/** 날짜 한 칸. 아래는 기록한 날 기분 우표, 쉬어 간 날 쉼 우표, 기록 전 오늘 빈 우표 틀이고, 후미가 오기 전 날은 비어 있다 */
function DayFace({ label, weekday, day, mood, rested = false, today = false }: { label: string; weekday: string; day: number; mood?: Mood; rested?: boolean; today?: boolean }) {
  const kind = mood ?? (rested ? "rest" : today ? "empty" : null);
  return (
    <>
      <span className={styles.srOnly}>{label}</span>
      <span aria-hidden="true">{weekday}</span>
      <b aria-hidden="true">{day}</b>
      {kind === null ? <i aria-hidden="true" className={styles.daySlot} /> : <Stamp kind={kind} size="M" className={styles.dayStamp} />}
    </>
  );
}
