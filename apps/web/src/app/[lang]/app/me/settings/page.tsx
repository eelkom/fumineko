import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { SettingsScreen } from "@/features/me/SettingsScreen";
import { ScreenTransition } from "@/shared/ui/ScreenTransition";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "settings" });
  return { title: t("title") };
}

/** 웹 앱의 설정. 저장소는 웹 앱 레이아웃이 맡고, 화면 이동으로 연 화면이라 하단 내비는 없다 */
export default function SettingsRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <ScreenTransition>
      <SettingsScreen />
    </ScreenTransition>
  );
}
