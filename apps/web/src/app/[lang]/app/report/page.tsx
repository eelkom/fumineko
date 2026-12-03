import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { ReportScreen } from "@/features/report/ReportScreen";
import { ScreenTransition } from "@/shared/ui/ScreenTransition";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "report" });
  return { title: t("title") };
}

/** 웹 앱의 리포트. 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function ReportRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <ScreenTransition>
      <ReportScreen />
    </ScreenTransition>
  );
}
