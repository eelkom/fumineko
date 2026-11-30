"use client";

import { useSearchParams } from "next/navigation";
import { DATE_PARAM, readDateParam } from "@/shared/lib/appPaths";
import { TodayScreen } from "./TodayScreen";

/**
 * 오늘 화면 경로. 첫 방문에도 환영 장 없이 바로 오늘 화면이고, 인사는 무대 위 후미의 말풍선이 한다.
 * `?date=YYYY-MM-DD`가 맞는 날짜면 그날 마디를 고른 채 연다(후미 탭 기록 목록이 쓴다).
 */
export function TodayRoute() {
  const date = readDateParam(useSearchParams().get(DATE_PARAM));
  return <TodayScreen initialFocusDate={date} />;
}
