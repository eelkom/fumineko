"use client";

import { addDays, localDateToDate, weekdaySun0, type CharacterId, type DayCell, type LocalDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { CHARACTER_ART } from "@/entities/pet/art/index";
import { HandLine } from "@/entities/pet/HandLine";
import { LEAD } from "@/entities/pet/useCharacter";
import type { CardArtPart } from "@/entities/share/drawMonthCard";
import { DayStamp } from "./DayStamp";
import { isPickable } from "./pickDay";
import { Legs, LEGS_SIZE } from "./WallLegs";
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
 * 한 달 담장 달력(위젯 큰 달력과 같은 그림). 일요일에 시작하는 7열이고, 요일 줄 위와 달력 맨 아래에 갈색 담장 선이 있다.
 * 요일 글자는 위 선 아래에 있고 오늘 요일만 굵다. 칸에는 테두리가 없고 날짜 숫자 아래에 그날 우표가 놓인다(DayStamp).
 * 후미는 오늘 요일 열에서 위 선 너머로 머리와 앞발을 내밀고, 아래 선 밑으로 뒷다리와 꼬리가 내려온다. 다른 달을 볼 때도 오늘 요일 열이다.
 * 오늘이 주 끝 쪽(목요일부터)이면 꼬리를 왼쪽으로 돌려 달력 밖으로 나가지 않게 한다.
 */
export function WallCalendar({ monthLabel, days, leadingBlanks, today, selected, seal, onPick }: WallCalendarProps) {
  const t = useTranslations("report");
  const format = useFormatter();
  const dayLabel = useDayLabel();
  const character = LEAD;
  const coat = CHARACTER_ART[LEAD].coat.base;
  const todayCol = weekdaySun0(today);
  const firstSunday = addDays(days[0]?.date ?? today, -leadingBlanks);
  const weekdays = Array.from({ length: WEEK_DAYS }, (_, i) => format.dateTime(localDateToDate(addDays(firstSunday, i)), { weekday: "short" }));
  const trailing = (WEEK_DAYS - ((leadingBlanks + days.length) % WEEK_DAYS)) % WEEK_DAYS;
  const style = { "--col": todayCol, "--coat": coat } as CSSProperties;

  return (
    <div className={styles.wall} style={style} data-tail={todayCol >= TAIL_FLIP_FROM ? "left" : "right"}>
      <PeekBack character={character} seal={seal} />
      <WallLine place="top" />
      <WallLine place="bottom" />
      <div className={styles.weekdays} aria-hidden="true">
        {weekdays.map((w, i) => (
          <span key={i} className={i === todayCol ? styles.weekdayToday : undefined}>
            {w}
          </span>
        ))}
      </div>
      <ol key={days[0]?.date} className={styles.days} aria-label={t("calendar", { month: monthLabel })}>
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <li key={`lead-${i}`} aria-hidden="true" />
        ))}
        {days.map((cell) => (
          <li key={cell.date} className={styles.day} aria-current={cell.date === today ? "date" : undefined}>
            {isPickable(cell) ? (
              <button type="button" className={styles.pick} aria-label={dayLabel(cell)} aria-pressed={selected === cell.date} onClick={() => onPick(cell.date)}>
                <DayStamp cell={cell} isToday={cell.date === today} />
              </button>
            ) : (
              <span className={styles.still} role="img" aria-label={dayLabel(cell)}>
                <DayStamp cell={cell} isToday={cell.date === today} />
              </span>
            )}
          </li>
        ))}
        {Array.from({ length: trailing }, (_, i) => (
          <li key={`trail-${i}`} aria-hidden="true" />
        ))}
      </ol>
      <PeekFront />
      <Legs character={character} />
    </div>
  );
}

/*
 * 머리, 목, 앞발, 다리, 꼬리는 확정 시안(목요일 열, 가운데 x=217.5)의 좌표를 그대로 쓰고,
 * SVG를 오늘 열 가운데에 맞춰 옮긴다. 위 담장 선 위끝은 y=69.7(목이 끝나는 자리)이고 앞발은 선 위에 얹힌다.
 */
const PAW = (x: number) => `M${x} 66.7 V64.2 C${x} 58.7 ${x + 14} 58.7 ${x + 14} 64.2 V66.7 C${x + 14} 71.2 ${x} 71.2 ${x} 66.7 Z`;
/** 그림을 화면 밖(공유 카드)에 쓸 때는 클래스 대신 크기를 준다 */
interface PeekProps {
  className?: string | undefined;
  size?: { width: number; height: number };
}

/** 화면 담장 달력의 머리 그림 크기(WallCalendar.module.css .peekBack) */
const PEEK_SIZE = { width: 67.6, height: 52.9 } as const;

/**
 * 달력 공유 카드에 옮길 담장 그림: 선 뒤 머리, 선 위 앞발, 아래 선 밑 꼬리. 화면 달력과 같은 그림을 화면 크기로 그린다.
 * 털색(--coat)은 감싼 상자에 두어 이미지로 옮길 때 값으로 바뀐다. 카드는 data-art 이름(CARD_ART_PARTS)으로 고른다
 */
export function WallCardArt({ character }: { character: CharacterId }) {
  const style = { "--coat": CHARACTER_ART[character].coat.base } as CSSProperties;
  return (
    <div style={style}>
      <div data-art={"peekBack" satisfies CardArtPart}>
        <PeekBack character={character} seal={null} className={undefined} size={PEEK_SIZE} />
      </div>
      <div data-art={"peekFront" satisfies CardArtPart}>
        <PeekFront className={undefined} size={PEEK_SIZE} />
      </div>
      <div data-art={"legs" satisfies CardArtPart}>
        <Legs character={character} className={undefined} size={LEGS_SIZE} />
      </div>
    </div>
  );
}

/** 오늘 기록 전 봉인과 목도리 색 */
const EMPTY_SEAL = "var(--color-rest)";

/** 담장 선 뒤: 머리. 오늘 요일 열 위로 내민다. 후미는 큰 머리를 선 바로 위에 얹고, 친구는 목과 저마다의 목 장식을 두른다 */
function PeekBack({ character, seal, className = styles.peekBack, size }: PeekProps & { character: CharacterId; seal: string | null }) {
  const { Face, headCenter, Neckwear, lying } = CHARACTER_ART[character];
  // 머리 원의 가운데를 시안의 머리 자리(목 가운데 x 217.5, y 33.98)에 둔다
  const [cx, cy] = headCenter;
  const neckwear = Neckwear?.draw(seal ?? EMPTY_SEAL);
  // 목이 있으면 목 위에 줄여 얹고, 누운 몸(목 없음)은 큰 머리를 선 바로 위에 얹는다
  const headAt = lying ? "translate(217.5 50)" : "translate(217.5 33.98) scale(0.84)";
  return (
    <svg className={className} viewBox="171.5 0 92 72" {...size} aria-hidden="true">
      <HandLine>
        {!lying && <path d="M203.5 40 V69.7 H231.5 V40" fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />}
        <g transform={`${headAt} translate(${-cx} ${-cy})`}>
          {Neckwear?.behindHead && neckwear}
          <Face />
          {Neckwear && !Neckwear.behindHead && neckwear}
        </g>
      </HandLine>
    </svg>
  );
}

/* 담장 선: 후미 손 선처럼 끝이 둥글고 아주 살짝 휜 갈색 선. 폭은 달력에 맞춰 늘고 굵기는 CSS --line이다.
   viewBox 높이 12 안에서 위 선 가운데는 y 5, 아래 선 가운데는 y 7 근처다(CSS .wallLine 자리의 기준) */
const WALL_LINE = {
  top: "M2 5.6 C60 4.6 130 4.4 200 4.8 S300 5.4 320 5.8",
  bottom: "M2 5.2 C80 5.8 150 6 220 5.6 S300 5 320 4.8",
} as const;

function WallLine({ place }: { place: keyof typeof WALL_LINE }) {
  return (
    <svg className={styles.wallLine} data-place={place} viewBox="0 0 322 12" preserveAspectRatio="none" aria-hidden="true">
      <path d={WALL_LINE[place]} fill="none" stroke="var(--color-brown)" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** 담장 선 위: 두 앞발 */
function PeekFront({ className = styles.peekFront, size }: PeekProps) {
  return (
    <svg className={className} viewBox="171.5 0 92 72" {...size} aria-hidden="true">
      <HandLine>
        {[195.5, 225.5].map((x) => (
          <g key={x}>
            <path d={PAW(x)} fill="var(--coat)" stroke="var(--color-brown)" strokeWidth="2" strokeLinejoin="round" />
            <path d={`M${x + 4.6} 70.3 v-2.6 M${x + 9.4} 70.3 v-2.6`} fill="none" stroke="var(--color-brown)" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        ))}
      </HandLine>
    </svg>
  );
}

