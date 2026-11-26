"use client";

import { addDays, localDateToDate, MOOD_PATTERNS, weekdaySun0, type CharacterId, type DayCell, type LocalDate } from "@fumineko/domain";
import { FRAME } from "@fumineko/pet-geometry";
import { useFormatter, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Motif } from "@/features/pet/art";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter, useCoatColor } from "@/features/pet/useCharacter";
import { linkColor } from "@/shared/colors";
import { isPickable } from "./pickDay";
import { useDayLabel } from "./useDayLabel";
import styles from "./WallCalendar.module.css";

const WEEK_DAYS = 7;

interface WallCalendarProps {
  /** 화면 읽기에 쓰는 달 이름("11월") */
  monthLabel: string;
  days: readonly DayCell[];
  leadingBlanks: number;
  today: LocalDate;
  selected: LocalDate | null;
  /** 오늘의 봉인 색. 오늘 기록 전이면 null(빈 봉인) */
  seal: string | null;
  onPick: (date: LocalDate) => void;
}

/**
 * 한 달 담장. 일요일에 시작하는 7열이고 칸 하나가 담장 블록이다. 맨 위 갓돌에 요일을 새기고 오늘 요일만 굵게 쓴다.
 * 후미는 오늘 요일 열 위로 머리와 앞발을 내밀고, 담장 아래로 뒷다리와 꼬리가 보인다. 요일이 바뀌면 그 열로 옮겨 간다.
 * 기록한 날은 기분 우표, 쉬는 날은 달 우표, 오늘은 날짜 밑줄, 아직 오지 않은 날은 옅은 숫자, 1일 앞과 말일 뒤에 남는 블록은 꽃 블록이다.
 * 오늘이 주 끝 쪽(목요일부터)이면 꼬리를 왼쪽으로 돌려 담장 밖으로 나가지 않게 한다.
 */
export function WallCalendar({ monthLabel, days, leadingBlanks, today, selected, seal, onPick }: WallCalendarProps) {
  const t = useTranslations("report");
  const format = useFormatter();
  const dayLabel = useDayLabel();
  const character = useCharacter();
  const coat = useCoatColor();
  const todayCol = weekdaySun0(today);
  const firstSunday = addDays(days[0]?.date ?? today, -leadingBlanks);
  const weekdays = Array.from({ length: WEEK_DAYS }, (_, i) => format.dateTime(localDateToDate(addDays(firstSunday, i)), { weekday: "short" }));
  const trailing = (WEEK_DAYS - ((leadingBlanks + days.length) % WEEK_DAYS)) % WEEK_DAYS;
  const style = { "--col": todayCol, "--coat": coat } as CSSProperties;

  return (
    <div className={styles.wall} style={style} data-tail={todayCol >= 4 ? "left" : "right"}>
      <Peek character={character} seal={seal} />
      <div className={styles.cap} aria-hidden="true">
        {weekdays.map((w, i) => (
          <span key={i} className={i === todayCol ? styles.capToday : undefined}>
            {w}
          </span>
        ))}
      </div>
      <ol className={styles.blocks} aria-label={t("calendar", { month: monthLabel })}>
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <li key={`lead-${i}`} className={styles.flower} aria-hidden="true" />
        ))}
        {days.map((cell) => (
          <li key={cell.date} className={styles.block} aria-current={cell.date === today ? "date" : undefined}>
            {isPickable(cell) ? (
              <button type="button" className={styles.pick} aria-label={dayLabel(cell)} aria-pressed={selected === cell.date} onClick={() => onPick(cell.date)}>
                <Face cell={cell} />
              </button>
            ) : (
              <span className={styles.still} role="img" aria-label={dayLabel(cell)}>
                <Face cell={cell} />
              </span>
            )}
          </li>
        ))}
        {Array.from({ length: trailing }, (_, i) => (
          <li key={`trail-${i}`} className={styles.flower} aria-hidden="true" />
        ))}
      </ol>
      {LEGS}
    </div>
  );
}

/** 블록 얼굴. 날짜 숫자는 CSS로 그린다. 칸 이름("11월 24일 화요일, 좋아")이 숫자를 품어 보이는 글과 이름이 어긋나지 않게 한다 */
function Face({ cell }: { cell: DayCell }) {
  const day = Number(cell.date.slice(8));
  if (cell.state === "recorded")
    return (
      <span className={styles.stamp} style={{ background: linkColor(cell.mood) }} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox={`0 ${FRAME.bodyY - 7} 40 40`}>
          <Motif patternId={MOOD_PATTERNS[cell.mood]} ink="#fff" />
        </svg>
      </span>
    );
  if (cell.state === "rested")
    return (
      <span className={styles.rest} aria-hidden="true">
        <b data-day={day} />
        <svg viewBox="0 0 22 17">
          <path d="M13.5 3.2 A6 6 0 1 0 15.6 14 A4.6 4.6 0 1 1 13.5 3.2 Z" />
        </svg>
      </span>
    );
  return (
    <span className={cell.state === "today" ? styles.today : styles.plain} data-day={day} aria-hidden="true" />
  );
}

/** 오늘 요일 열 위로 내민 머리와 두 앞발, 목줄 아래 봉투 */
function Peek({ character, seal }: { character: CharacterId; seal: string | null }) {
  return (
    <div className={styles.peek} aria-hidden="true">
      <CharacterFace character={character} size={56} />
      <svg className={styles.envelope} viewBox="-6 -5 12 9">
        <rect x="-5.6" y="-4.2" width="11.2" height="8" rx="1" fill="#fff" stroke="var(--color-brown)" strokeWidth="1.1" />
        <path d="M-5 -3.6 L0 -.4 L5 -3.6" fill="none" stroke="var(--color-brown)" strokeWidth=".9" strokeLinejoin="round" />
        <circle cx="0" cy="-.6" r="1.5" fill={seal ?? "var(--color-rest)"} stroke="var(--color-brown)" strokeWidth=".6" />
      </svg>
      <i className={styles.paw} />
      <i className={styles.paw} />
    </div>
  );
}

const TAIL = "M8 -6 C20 14 44 26 62 16 C74 9 72 -2 64 -1";
const leg = (dx: number) => `M${dx - 6.5} -8 V13 C${dx - 6.5} 19.5 ${dx + 6.5} 19.5 ${dx + 6.5} 13 V-8 Z`;

/** 담장 아래로 보이는 뒷다리 둘과 꼬리. 윗부분은 담장 뒤에 가려지고, 털색은 담장의 --coat를 따른다. 모양이 늘 같아 한 번만 만든다 */
const LEGS = (
  <svg className={styles.legs} viewBox="-40 -10 120 34" aria-hidden="true">
    <path d={TAIL} fill="none" stroke="var(--color-brown)" strokeWidth="10" strokeLinecap="round" />
    <path d={TAIL} fill="none" stroke="var(--coat)" strokeWidth="6" strokeLinecap="round" />
    {[-10, 10].map((dx) => (
      <path key={dx} d={leg(dx)} fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
    ))}
  </svg>
);
