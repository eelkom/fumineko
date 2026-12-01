"use client";

import { useTranslations } from "next-intl";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import styles from "./Today.module.css";

/**
 * 오늘 무대 우체통에 와 있는 후미의 소식. 투입구에서 봉투가 비스듬히 나와 있고 옆에 빨간 깃발이 선다.
 * 누르면 onOpen(말풍선이 소식이 되고 그날 다시 오지 않는다)
 */
export function NewsEnvelope({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("news");
  const leadName = useCharacterName();
  return (
    <button type="button" className={styles.news} aria-label={t("envelope", { name: leadName })} onClick={onOpen}>
      <svg width="40" height="37" viewBox="0 0 40 37" aria-hidden="true">
        <g data-news="envelope" transform="rotate(-14 15 13)">
          <rect x="4" y="5" width="22" height="16" rx="2" fill="var(--color-cream)" stroke="var(--color-brown)" strokeWidth="1.6" />
          <path d="M5 6 L15 14 L25 6" fill="none" stroke="var(--color-brown)" strokeWidth="1.4" />
          <circle cx="15" cy="14" r="2.6" fill="var(--color-collar)" />
        </g>
        <g data-news="flag">
          <path d="M33 4 V21" stroke="var(--color-brown)" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M33 4 H40 V9 H33 Z" fill="var(--color-collar)" stroke="var(--color-brown)" strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      </svg>
    </button>
  );
}
