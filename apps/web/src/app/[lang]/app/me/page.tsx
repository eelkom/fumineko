import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { MyPage } from "@/features/me/MyPage";
import { YardScreen } from "@/features/yard/YardScreen";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "me" });
  return { title: t("title") };
}

/** 웹 앱의 후미 탭(후미네 마당). 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function MyPageRoute({ params }: { params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <MyPage>
      <YardScreen />
    </MyPage>
  );
}
