import { setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { TodayRoute } from "@/features/today/TodayRoute";

/** 웹 앱의 오늘 화면. 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function AppHome({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  // 주소 쿼리를 읽는 부분만 브라우저에서 그려 화면은 계속 정적으로 만든다
  return (
    <Suspense>
      <TodayRoute />
    </Suspense>
  );
}
