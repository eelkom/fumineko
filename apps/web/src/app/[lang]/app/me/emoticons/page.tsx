import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { EmoticonScreen } from "@/features/emoticons/EmoticonScreen";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "yard.emoticons" });
  return { title: t("title") };
}

/** 이모티콘. 후미 탭 꾸미기 줄의 "이모티콘"으로 여는 화면이라 하단 내비 없이 뒤로 버튼이 있다 */
export default function EmoticonsRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return <EmoticonScreen />;
}
