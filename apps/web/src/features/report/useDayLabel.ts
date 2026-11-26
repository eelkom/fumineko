"use client";

import { localDateToDate, type DayCell } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";

/** 칸의 읽기 이름. "11월 24일 화요일, 좋아"처럼 날짜와 상태(기록한 날은 그날 기분) */
export function useDayLabel() {
  const t = useTranslations();
  const format = useFormatter();
  return (cell: DayCell) => {
    const date = format.dateTime(localDateToDate(cell.date), { month: "long", day: "numeric", weekday: "long" });
    const state = cell.state === "recorded" ? t(`mood.${cell.mood}`) : t(`report.state.${cell.state}`);
    return `${date}, ${state}`;
  };
}
