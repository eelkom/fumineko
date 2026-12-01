"use client";

import { DEFAULT_LOCALE, isLocale, LOCALE_NAMES } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { useLanguageSheet } from "@/shared/ui/language/useLanguageSheet";
import styles from "./Settings.module.css";

/** 설정의 언어 묶음. 지금 언어가 값으로 보이는 줄이고, 누르면 오늘 화면 언어 버튼과 같은 언어 시트가 열린다 */
export function LanguageSection() {
  const t = useTranslations("languageMenu");
  const current = useLocale();
  const locale = isLocale(current) ? current : DEFAULT_LOCALE;
  const { open, sheet } = useLanguageSheet();
  return (
    <section className={styles.group} aria-labelledby="settings-language">
      <h2 id="settings-language" className={styles.groupName}>
        {t("label")}
      </h2>
      <button type="button" className={styles.row} aria-haspopup="dialog" onClick={open}>
        <span>{t("label")}</span>{" "}
        <span className={`${styles.value} ${styles.go}`} lang={locale}>
          {LOCALE_NAMES[locale]}
        </span>
      </button>
      {sheet}
    </section>
  );
}
