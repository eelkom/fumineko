"use client";

import { useSearchParams } from "next/navigation";
import { DATE_PARAM, readDateParam } from "@/shared/appPaths";
import { TodayScreen } from "./TodayScreen";

/** 오늘 화면 경로. `?date=YYYY-MM-DD`가 맞는 날짜면 그날 마디를 고른 채 연다(마이페이지 기록 목록이 쓴다) */
export function TodayRoute() {
  return <TodayScreen initialFocusDate={readDateParam(useSearchParams().get(DATE_PARAM))} />;
}
