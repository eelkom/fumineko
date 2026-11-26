"use client";

import { addDays, localDateToDate, weekdaySun0, type CharacterId, type DayCell, type LocalDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { CHARACTER_ART } from "@/features/pet/art/index";
import { useCharacter, useCoatColor } from "@/features/pet/useCharacter";
import { DayStamp } from "./DayStamp";
import { isPickable } from "./pickDay";
import { useDayLabel } from "./useDayLabel";
import styles from "./WallCalendar.module.css";

const WEEK_DAYS = 7;
/** 이 요일(목요일)부터는 꼬리를 왼쪽으로 돌려 담장 밖으로 나가지 않게 한다 */
const TAIL_FLIP_FROM = 4;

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
    <div className={styles.wall} style={style} data-tail={todayCol >= TAIL_FLIP_FROM ? "left" : "right"}>
      <PeekBack character={character} seal={seal} />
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
                <DayStamp cell={cell} />
              </button>
            ) : (
              <span className={styles.still} role="img" aria-label={dayLabel(cell)}>
                <DayStamp cell={cell} />
              </span>
            )}
          </li>
        ))}
        {Array.from({ length: trailing }, (_, i) => (
          <li key={`trail-${i}`} className={styles.flower} aria-hidden="true" />
        ))}
      </ol>
      <PeekFront seal={seal} letter={character === "fumi"} />
      {LEGS}
    </div>
  );
}

/*
 * 머리, 목, 앞발, 다리, 꼬리는 확정 시안(목요일 열, 가운데 x=217.5)의 좌표를 그대로 쓰고,
 * SVG를 오늘 열 가운데에 맞춰 옮긴다. 갓돌 위끝은 y=65.7, 담장 아래끝은 y=317.7이다.
 */
const PAW = (x: number) => `M${x} 66.7 V64.2 C${x} 58.7 ${x + 14} 58.7 ${x + 14} 64.2 V66.7 C${x + 14} 71.2 ${x} 71.2 ${x} 66.7 Z`;
const COLLAR = "M202 41 C204 51 211 55 218 55 C225 55 232 51 234 41";
const TAIL = "M226 311.7 C238 331.7 262 343.7 280 333.7 C292 326.7 290 315.7 282 316.7";
const LEG = (x: number) => `M${x} 309.7 V330.7 C${x} 337.2 ${x + 13} 337.2 ${x + 13} 330.7 V309.7 Z`;

/** 갓돌 뒤: 목, 목 장식, 머리. 오늘 요일 열 위로 내민다. 후미는 목줄을, 친구는 저마다의 목 장식을 두른다 */
function PeekBack({ character, seal }: { character: CharacterId; seal: string | null }) {
  const { Face, headCenter, Neckwear } = CHARACTER_ART[character];
  // 머리 원의 가운데를 시안의 머리 자리(목 가운데 x 217.5, y 33.98)에 둔다
  const [cx, cy] = headCenter;
  const neckwear = Neckwear?.draw(seal ?? "var(--color-rest)");
  return (
    <svg className={styles.peekBack} viewBox="171.5 0 92 72" aria-hidden="true">
      <path d="M203.5 40 V69.7 H231.5 V40" fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
      {character === "fumi" && (
        <>
          <path d={COLLAR} fill="none" stroke="var(--color-brown)" strokeWidth="5" />
          <path d={COLLAR} fill="none" stroke="var(--color-collar)" strokeWidth="3" />
        </>
      )}
      <g transform={`translate(217.5 33.98) scale(0.84) translate(${-cx} ${-cy})`}>
        {Neckwear?.behindHead && neckwear}
        <Face />
        {Neckwear && !Neckwear.behindHead && neckwear}
      </g>
    </svg>
  );
}

/** 갓돌 위: 두 앞발. 후미는 목줄 고리와 봉투(오늘 기록 전이면 빈 봉인)도 단다 */
function PeekFront({ seal, letter }: { seal: string | null; letter: boolean }) {
  return (
    <svg className={styles.peekFront} viewBox="171.5 0 92 72" aria-hidden="true">
      {[195.5, 225.5].map((x) => (
        <g key={x}>
          <path d={PAW(x)} fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${x + 4.6} 70.3 v-2.6 M${x + 9.4} 70.3 v-2.6`} fill="none" stroke="var(--color-brown)" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ))}
      {letter && <Letter seal={seal} />}
    </svg>
  );
}

/** 후미 목줄의 금색 고리와 거기 달린 봉투 */
function Letter({ seal }: { seal: string | null }) {
  return (
    <>
      <circle cx="218" cy="55.6" r="1.2" fill="none" stroke="#F5C842" strokeWidth="1" />
      <g transform="translate(218.5 60.9) rotate(-4)">
        <rect x="-5.6" y="-4.2" width="11.2" height="8" rx="1" fill="#fff" stroke="var(--color-brown)" strokeWidth="1.1" />
        <path d="M-5 -3.6 L0 -.4 L5 -3.6" fill="none" stroke="var(--color-brown)" strokeWidth=".9" strokeLinejoin="round" />
        <circle cx="0" cy="-.6" r="1.5" fill={seal ?? "var(--color-rest)"} stroke="var(--color-brown)" strokeWidth=".6" />
      </g>
    </>
  );
}

/** 담장 뒤: 뒷다리 둘과 꼬리. 윗부분은 담장에 가려진다. 모양이 늘 같아 한 번만 만든다 */
const LEGS = (
  <svg className={styles.legs} viewBox="171.5 300 120 46" aria-hidden="true">
    <path d={TAIL} fill="none" stroke="var(--color-brown)" strokeWidth="10" strokeLinecap="round" />
    <path d={TAIL} fill="none" stroke="var(--coat)" strokeWidth="6" strokeLinecap="round" />
    <path d="M272 339.2 C284 336.7 290 327.7 287 319.7" fill="none" stroke="#9E958A" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
    {[201.5, 221.5].map((x) => (
      <g key={x}>
        <path d={LEG(x)} fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
        <path d={`M${x + 4.5} 335.3 v-3 M${x + 8.5} 335.3 v-3`} fill="none" stroke="var(--color-brown)" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    ))}
    <ellipse cx="222" cy="338.7" rx="30" ry="2.2" fill="#000" fillOpacity=".06" />
  </svg>
);
