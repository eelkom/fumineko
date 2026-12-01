"use client";

import { LOCALE_NAMES, LOCALES } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, type MouseEvent } from "react";
import { REMEMBER_PARAM } from "@/i18n/cookie";
import styles from "./Language.module.css";

/**
 * 언어 시트. 웹 오늘 화면 머리의 언어 버튼과 설정의 언어 행이 같은 시트를 연다.
 * 언어마다 같은 화면의 그 언어 주소로 가는 줄이고, 지금 언어에 체크가 붙는다.
 * 언어가 바뀌면 바깥 레이아웃부터 새로 그리므로 클라이언트 라우터 대신 보통 링크로 페이지를 새로 연다.
 * 링크의 표시(`?remember`)를 보고 proxy.ts가 고른 언어를 기억한다.
 * 닫기, Esc, 바깥 막을 누르면 닫히고, 닫히면 연 버튼으로 초점이 돌아간다.
 */
export default function LanguageSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("languageMenu");
  const current = useLocale();
  // [lang] 아래에서만 쓰이므로 첫 조각이 언어다
  const rest = usePathname().replace(/^\/[^/]+/, "");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // 열 때 모달로 띄우고(jsdom에는 showModal이 없을 수 있다), 닫혀 사라지면 연 버튼으로 초점을 돌린다
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
    return () => before?.focus();
  }, []);

  // 대화상자 자신이 받은 누름은 막을 누른 것이다(내용은 안쪽 .body가 다 덮는다)
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) dialog.current.close();
  };

  return (
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <span className={styles.grip} aria-hidden="true" />
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {t("label")}
          </h2>
          <button type="button" className={styles.close} aria-label={t("close")} onClick={() => dialog.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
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
                  <svg className={styles.check} width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10.5 L8.5 15 L16 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
