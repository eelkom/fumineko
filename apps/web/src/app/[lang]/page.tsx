import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { Link } from "@/i18n/navigation";
import { LanguageMenu } from "@/shared/LanguageMenu";
import styles from "./page.module.css";

/** 공개 첫 페이지 자리. 랜딩과 `/[lang]/try`는 체험 페이지 PR에서 채운다. */
export default function Home({ params }: { params: Promise<{ lang: string }> }) {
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
