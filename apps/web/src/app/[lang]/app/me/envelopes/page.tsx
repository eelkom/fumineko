import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { EnvelopesScreen } from "@/features/me/EnvelopesScreen";
import { ScreenTransition } from "@/shared/ui/ScreenTransition";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "me" });
  return { title: t("entries") };
}

/** 후미 탭에서 화면 이동으로 여는 목록. 저장소는 웹 앱 레이아웃이 맡고 하단 내비는 없다 */
export default function EnvelopesRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <ScreenTransition>
      <EnvelopesScreen />
    </ScreenTransition>
  );
}
