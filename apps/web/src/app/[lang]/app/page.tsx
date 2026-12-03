import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { TodayRoute } from "@/features/today/TodayRoute";
import { ScreenTransition } from "@/shared/ui/ScreenTransition";
import { routing } from "@/i18n/routing";
import { alternatesFor } from "@/seo/publicPages";

type Props = { params: Promise<{ lang: string }> };

/** 공개 첫 페이지 자리라 언어별 주소를 단다. 레이아웃에 두면 아래 화면(`/app/me` 등)도 물려받아 여기에만 둔다 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(routing.locales, lang) ? { alternates: alternatesFor(lang, "/app") } : {};
}

/** 웹 앱의 오늘 화면이자 처음 온 사람의 첫 화면. 저장소와 내비는 웹 앱 레이아웃이 맡는다 */
export default function AppHome({ params }: Props) {
  setRequestLocale(use(params).lang);
  return (
    <ScreenTransition>
      <TodayRoute />
    </ScreenTransition>
  );
}
