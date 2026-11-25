"use client";

import { LOCALE_NAMES, LOCALES } from "@nobinobi/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { REMEMBER_PARAM } from "@/i18n/cookie";
import styles from "./LanguageMenu.module.css";

/**
 * 언어 메뉴. 같은 화면의 다른 언어 주소로 옮긴다.
 * 언어가 바뀌면 바깥 레이아웃부터 새로 그리므로 클라이언트 라우터 대신 보통 링크로 페이지를 새로 연다.
 * 링크의 표시(`?remember`)를 보고 proxy.ts가 고른 언어를 기억한다. 화면이 준비되기 전에 눌러도 같다.
 */
export function LanguageMenu() {
  const t = useTranslations("languageMenu");
  const current = useLocale();
  // [lang] 아래에서만 쓰이므로 첫 조각이 언어다
  const rest = usePathname().replace(/^\/[^/]+/, "");
  return (
    <nav aria-label={t("label")} className={styles.menu}>
      <ul className={styles.list}>
        {LOCALES.map((locale) => (
          <li key={locale}>
            <a
              href={`/${locale}${rest}?${REMEMBER_PARAM}`}
              hrefLang={locale}
              lang={locale}
              aria-current={locale === current ? "page" : undefined}
              className={styles.link}
            >
              {LOCALE_NAMES[locale]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
