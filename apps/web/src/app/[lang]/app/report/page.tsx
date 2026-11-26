import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { ReportScreen } from "@/features/report/ReportScreen";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "report" });
  return { title: t("title") };
}

/** 웹 앱의 리포트. 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function ReportRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  // 리포트 화면은 주소 쿼리(보기)를 읽어 브라우저에서 그리고, 경로는 계속 정적으로 만든다
  return (
    <Suspense>
      <ReportScreen />
    </Suspense>
  );
}
