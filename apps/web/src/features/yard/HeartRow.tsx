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
            <path transform="translate(1.5 2.5)" d="M7.5 13C2.5 9.5 0 7 0 3.8 0 1.5 1.7 0 3.7 0c1.6 0 3 .9 3.8 2.3C8.3.9 9.7 0 11.3 0 13.3 0 15 1.5 15 3.8 15 7 12.5 9.5 7.5 13Z" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        ))}
      </span>
      <span className={styles.heartCaption}>{caption}</span>
    </div>
  );
}
