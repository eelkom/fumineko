"use client";

import { useLocale, useTranslations } from "next-intl";
import { LEGAL_LINK_LABEL, legalHref, POLICY_LINKS } from "@/shared/lib/legalLinkOrder";
import styles from "./Me.module.css";

/** 약관과 정책: 이용약관, 개인정보처리방침, 오픈소스 라이선스. 공개 페이지라 웹 앱 밖으로 나가는 보통 링크다 */
export function PolicySection() {
  const t = useTranslations("legal");
  const lang = useLocale();
  return (
    <section className={styles.section} aria-labelledby="me-policies">
      <h2 id="me-policies" className={styles.heading}>
        {t("policies")}
      </h2>
      <ul className={styles.policyLinks}>
        {POLICY_LINKS.map((link) => (
          <li key={link}>
            <a href={legalHref(lang, link)}>{t(LEGAL_LINK_LABEL[link])}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
