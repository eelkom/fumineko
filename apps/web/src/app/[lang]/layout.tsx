import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AppUpdateGate } from "@/features/appUpdate/AppUpdateGate";
import { LegalSheet } from "@/features/legal/LegalSheet";
import { routing } from "@/i18n/routing";
import { StripInternalParam } from "@/platform/analytics/StripInternalParam";
import { iosAppId, smartAppBanner } from "@/platform/appStore";
import { VercelAnalytics } from "@/platform/analytics/VercelAnalytics";
import { AndroidBackButton } from "@/platform/backButton/AndroidBackButton";
import { isAppBuild } from "@/platform/buildTarget";
import { LaunchReady } from "@/platform/launchCover/LaunchReady";
import { LockScrollWhenFits } from "@/platform/LockScrollWhenFits";
import { RememberAppLocale } from "@/platform/RememberAppLocale";
import { APPLE_TOUCH_ICON, FAVICON } from "@/seo/appIcons";
import { siteUrl } from "@/seo/siteUrl";
import { fontVariables } from "../fonts";
import { LazyJaFonts } from "../LazyJaFonts";
import { rootViewport } from "../viewport";
import "../globals.css";
// 앱 빌드에서만 규칙이 있다. 웹 빌드는 빈 파일로 바뀐다(next.config.ts). globals.css 뒤에 와야 같은 속성에서 이긴다
import "@/platform/nativeShell.css";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };

export const viewport = rootViewport;

export const generateStaticParams = () => routing.locales.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "meta" });
  return {
    metadataBase: new URL(siteUrl()),
    // 앱 빌드는 설치된 앱이라 웹 매니페스트를 싣지 않는다
    ...(!isAppBuild && { manifest: `/${lang}/manifest.webmanifest` }),
    // iPhone Safari의 스마트 앱 배너. App Store 앱 ID가 있는 웹 빌드에만 둔다
    ...smartAppBanner(isAppBuild ? null : iosAppId()),
    icons: { icon: FAVICON, apple: APPLE_TOUCH_ICON },
    title: { default: t("name"), template: `%s | ${t("name")}` },
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) notFound();
  setRequestLocale(lang);
  return (
    <html lang={lang} className={fontVariables}>
      <body>
        {/* 일본어 글꼴은 여기서 바로 가져오지 않는다. 가져오면 모든 언어의 HTML이 그 선언 CSS를 연결한다 */}
        {lang === "ja" && <LazyJaFonts />}
        <NextIntlClientProvider>
          {children}
          {/* 앱 빌드는 켤 때 최소 지원 버전을 확인하고, Android의 뒤로 가기를 화면에 잇는다 */}
          {isAppBuild && <AppUpdateGate />}
          {isAppBuild && <AndroidBackButton />}
        </NextIntlClientProvider>
        <StripInternalParam />
        {/* 앱 빌드에는 웹 방문 분석이 없고, 언어는 proxy 대신 기기에 남기며, 내용이 화면에 들어가면 스크롤을 고정하고, 첫 화면이 그려지면 시작 화면 덮개를 걷게 하고, 새 창으로 여는 약관 링크를 앱 안에서 연다 */}
        {isAppBuild ? (
          <>
            <RememberAppLocale lang={lang} />
            <LockScrollWhenFits />
            <LaunchReady />
            <LegalSheet />
          </>
        ) : (
          <VercelAnalytics />
        )}
      </body>
    </html>
  );
}
