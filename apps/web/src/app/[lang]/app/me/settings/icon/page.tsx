import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { AppIconScreen } from "@/features/appIcon/AppIconScreen";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "settings.appIcon" });
  return { title: t("title") };
}

/** 앱 아이콘. 설정의 단골 묶음으로 여는 화면이라 하단 내비 없이 뒤로 버튼이 있다 */
export default function AppIconRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return <AppIconScreen />;
}
