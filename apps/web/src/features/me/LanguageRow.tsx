"use client";

import { DEFAULT_LOCALE, isLocale, LOCALE_NAMES } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { useLanguageSheet } from "@/shared/ui/language/useLanguageSheet";
import styles from "./Me.module.css";

/** 설정의 언어 행. 지금 언어가 값으로 보이고, 누르면 오늘 화면 언어 버튼과 같은 언어 시트가 열린다 */
export function LanguageRow() {
  const t = useTranslations("languageMenu");
  const current = useLocale();
  const locale = isLocale(current) ? current : DEFAULT_LOCALE;
  const { open, sheet } = useLanguageSheet();
  return (
    <>
      <button type="button" className={styles.valueRow} aria-haspopup="dialog" onClick={open}>
        <span>{t("label")}</span>{" "}
        <span className={styles.value} lang={locale}>
          {LOCALE_NAMES[locale]}
        </span>
      </button>
      {sheet}
    </>
  );
}
