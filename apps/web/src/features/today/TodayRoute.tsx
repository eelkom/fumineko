"use client";

import { shouldShowWelcome } from "@fumineko/domain";
import { useSearchParams } from "next/navigation";
import { DATE_PARAM, readDateParam } from "@/shared/appPaths";
import { useAppStore } from "@/store/AppStoreProvider";
import { TodayScreen } from "./TodayScreen";
import { WelcomeCard } from "./WelcomeCard";

/**
 * 오늘 화면 경로. 첫 방문이면 환영 한 장을 먼저 보인다.
 * `?date=YYYY-MM-DD`가 맞는 날짜면 그날 마디를 고른 채 연다(마이페이지 기록 목록이 쓴다).
 */
export function TodayRoute() {
  const date = readDateParam(useSearchParams().get(DATE_PARAM));
  const welcome = useAppStore((s) => shouldShowWelcome(s.profiles, s.entries));
  return welcome ? <WelcomeCard /> : <TodayScreen initialFocusDate={date} />;
}
