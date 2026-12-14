"use client";

import { heartView, type YardState } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { HEART_PATH } from "@/entities/pet/heartArt";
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
            <path transform="translate(1.5 2.5)" d={HEART_PATH} strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        ))}
      </span>
      <span className={styles.heartCaption}>{caption}</span>
    </div>
  );
}
