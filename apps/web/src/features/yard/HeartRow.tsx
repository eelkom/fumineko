"use client";

import { heartView, type YardState } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import styles from "./Yard.module.css";

/** 후미 마음 줄: 다섯 칸 하트(찬 칸, 흐려진 칸, 빈 칸)와 오른쪽 설명 */
export function HeartRow({ state, caption }: { state: YardState; caption: string }) {
  const t = useTranslations("yard");
  const view = heartView(state);
  const cells = [...Array<"filled">(view.filled).fill("filled"), ...Array<"faded">(view.faded).fill("faded"), ...Array<"empty">(view.empty).fill("empty")];
  return (
    <div className={styles.heart}>
      <span className={styles.heartLabel}>{t("heart.label")}</span>
      <span className={styles.hearts} role="img" aria-label={t("heartCells", { level: view.level + 1, filled: view.filled, faded: view.faded })}>
        {cells.map((cell, i) => (
          <svg key={i} data-cell={cell} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M9 15.5C9 15.5 2 11.2 2 6.6C2 4.4 3.7 2.8 5.7 2.8C7.1 2.8 8.3 3.6 9 4.8C9.7 3.6 10.9 2.8 12.3 2.8C14.3 2.8 16 4.4 16 6.6C16 11.2 9 15.5 9 15.5Z" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        ))}
      </span>
      <span className={styles.heartCaption}>{caption}</span>
    </div>
  );
}
