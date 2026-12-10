"use client";

import { useLocale, useTranslations } from "next-intl";
import { useLanguageSheet } from "./useLanguageSheet";
import styles from "./Language.module.css";

/** 웹 오늘 화면 머리 오른쪽 위의 언어 버튼. 지구 아이콘과 지금 언어 표시(KO, EN, JA)이고 누르면 언어 시트가 열린다 */
export function LanguageButton() {
  const t = useTranslations("languageMenu");
  const code = useLocale().toUpperCase();
  const { open, sheet } = useLanguageSheet();
  return (
    <>
      <button type="button" className={styles.button} aria-haspopup="dialog" aria-label={t("button", { code })} onClick={open}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M2 8 H14 M8 2 C5.5 4.5 5.5 11.5 8 14 M8 2 C10.5 4.5 10.5 11.5 8 14" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
        <span aria-hidden="true">{code}</span>
      </button>
      {sheet}
    </>
  );
}
