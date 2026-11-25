import type { Metadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { alternatesFor } from "@/seo/publicPages";
import { LanguageMenu } from "@/shared/LanguageMenu";
import styles from "./page.module.css";

type Props = { params: Promise<{ lang: string }> };

/** 언어별 주소는 공개 페이지에만 단다(레이아웃에 두면 웹 앱 화면도 물려받는다) */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(routing.locales, lang) ? { alternates: alternatesFor(lang, "") } : {};
}

/** 공개 첫 페이지 자리. 랜딩과 `/[lang]/try`는 체험 페이지 PR에서 채운다. */
export default function Home({ params }: Props) {
  setRequestLocale(use(params).lang);
  const t = useTranslations();
  return (
    <>
      <header className={styles.header}>
        <LanguageMenu />
      </header>
      <main className={styles.column}>
        <h1 className={styles.brand}>{t("meta.name")}</h1>
        <p className={styles.muted}>{t("meta.description")}</p>
        <Link href="/app">{t("home.start")}</Link>
      </main>
    </>
  );
}
