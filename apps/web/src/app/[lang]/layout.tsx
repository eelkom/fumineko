import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { routing } from "@/i18n/routing";
import { StripInternalParam } from "@/platform/analytics/StripInternalParam";
import { VercelAnalytics } from "@/platform/analytics/VercelAnalytics";
import { APPLE_TOUCH_ICON, FAVICON } from "@/seo/appIcons";
import { siteUrl } from "@/seo/siteUrl";
import { fontVariables } from "../fonts";
import { appViewport } from "../viewport";
import "../globals.css";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };

export const viewport = appViewport;

export const generateStaticParams = () => routing.locales.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "meta" });
  return {
    metadataBase: new URL(siteUrl()),
    manifest: `/${lang}/manifest.webmanifest`,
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
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <StripInternalParam />
        <VercelAnalytics />
      </body>
    </html>
  );
}
