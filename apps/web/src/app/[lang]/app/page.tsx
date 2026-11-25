import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { TodayScreen } from "@/features/today/TodayScreen";

/** 웹 앱의 오늘 화면. 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return <TodayScreen />;
}
