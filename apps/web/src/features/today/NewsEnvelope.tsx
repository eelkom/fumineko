"use client";

import { useTranslations } from "next-intl";
import { useCharacterName } from "@/features/pet/useCharacterName";
import styles from "./Today.module.css";

/** 오늘 무대 우체통 투입구에 와 있는 후미의 소식 봉투. 누르면 onOpen(말풍선이 소식이 되고 그날 다시 오지 않는다) */
export function NewsEnvelope({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("news");
  const leadName = useCharacterName();
  return (
    <button type="button" className={styles.news} aria-label={t("envelope", { name: leadName })} onClick={onOpen}>
      <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
        <rect x="1" y="1" width="24" height="18" rx="2" fill="var(--color-cream)" stroke="var(--color-brown)" strokeWidth="1.6" />
        <path d="M2 2 L13 11 L24 2" fill="none" stroke="var(--color-brown)" strokeWidth="1.4" />
        <circle cx="13" cy="11" r="3" fill="var(--color-collar)" />
      </svg>
    </button>
  );
}
