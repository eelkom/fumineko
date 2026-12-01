"use client";

import { LOCALE_NAMES, LOCALES } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { REMEMBER_PARAM } from "@/i18n/cookie";
import { Sheet } from "@/shared/ui/Sheet";
import styles from "./Language.module.css";

/**
 * 언어 시트. 웹 오늘 화면 머리의 언어 버튼과 설정의 언어 행이 같은 시트를 연다.
 * 언어마다 같은 화면의 그 언어 주소로 가는 줄이고, 지금 언어에 체크가 붙는다.
 * 언어가 바뀌면 바깥 레이아웃부터 새로 그리므로 클라이언트 라우터 대신 보통 링크로 페이지를 새로 연다.
 * 링크의 표시(`?remember`)를 보고 proxy.ts가 고른 언어를 기억한다.
 */
export default function LanguageSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("languageMenu");
  const tApp = useTranslations("app");
  const current = useLocale();
  // [lang] 아래에서만 쓰이므로 첫 조각이 언어다
  const rest = usePathname().replace(/^\/[^/]+/, "");
  return (
    <Sheet title={t("label")} closeLabel={tApp("close")} onClose={onClose}>
      <ul className={styles.list}>
        {LOCALES.map((locale) => (
          <li key={locale}>
            <a
              href={`/${locale}${rest}?${REMEMBER_PARAM}`}
              hrefLang={locale}
              lang={locale}
              aria-current={locale === current ? "page" : undefined}
              className={styles.row}
            >
              {LOCALE_NAMES[locale]}
              {locale === current && (
                <svg
                  className={styles.check}
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                >
                  <path
                    d="M4 10.5 L8.5 15 L16 5.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                </svg>
              )}
            </a>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
