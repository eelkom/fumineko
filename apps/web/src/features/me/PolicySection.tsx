"use client";

import { useLocale, useTranslations } from "next-intl";
import { LEGAL_LINK_LABEL, legalHref, POLICY_LINKS } from "@/shared/lib/legalLinkOrder";
import styles from "./Settings.module.css";

/** 설정의 약관과 정책 묶음: 이용약관, 개인정보처리방침, 오픈소스 라이선스 줄. 공개 페이지라 웹 앱 밖으로 나가는 보통 링크다 */
export function PolicySection() {
  const t = useTranslations("legal");
  const lang = useLocale();
  return (
    <section className={styles.group} aria-labelledby="settings-policies">
      <h2 id="settings-policies" className={styles.groupName}>
        {t("policies")}
      </h2>
      <ul className={styles.rows}>
        {POLICY_LINKS.map((link) => (
          <li key={link}>
            <a className={`${styles.row} ${styles.go}`} href={legalHref(lang, link)}>
              {t(LEGAL_LINK_LABEL[link])}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
