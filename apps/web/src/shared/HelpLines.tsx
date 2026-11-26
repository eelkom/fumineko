"use client";

import { helplinesFor } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import styles from "./HelpLines.module.css";

/** 화면 언어 지역의 도움받을 곳과 국제 안내. 오늘 화면의 안내 카드와 마이페이지 "힘들 때"가 함께 쓴다 */
export function HelpLines() {
  const t = useTranslations("help");
  const locale = useLocale();
  const lines = helplinesFor(locale);
  return (
    <ul className={styles.lines}>
      {lines.map((line) => (
        <li key={line.id} className={styles.line}>
          <span className={styles.name}>{t(`lines.${line.id}.name`)}</span>
          <span className={styles.hours}>{t(`lines.${line.id}.hours`)}</span>
          <span className={styles.actions}>
            {"tel" in line && (
              <a className={styles.action} href={`tel:${line.tel}`}>
                {t("call", { number: line.display })}
              </a>
            )}
            {"sms" in line && (
              <a className={styles.action} href={`sms:${line.sms}`}>
                {t("text", { number: line.display })}
              </a>
            )}
            {"url" in line && (
              <a className={styles.action} href={line.url} target="_blank" rel="noopener noreferrer">
                {t("open")}
              </a>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
