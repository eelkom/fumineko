import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { DecorateScreen } from "@/features/decorate/DecorateScreen";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "yard.decorate" });
  return { title: t("title") };
}

/** 꾸미기. 후미 탭의 꾸미기 칸으로 여는 화면이라 하단 내비 없이 뒤로 버튼이 있다 */
export default function DecorateRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return <DecorateScreen />;
}
