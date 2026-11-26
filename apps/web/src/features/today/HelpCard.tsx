"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { HelpLines } from "@/shared/HelpLines";
import styles from "./Help.module.css";

/**
 * 한 줄 기록에 위기 신호가 보인 날 랜덤 쪽지 대신 오는 조용한 카드. 접히지 않고 쪽지 자리에 펴진 채 놓인다.
 * 창이나 팝업으로 띄우지 않고 기록을 막지 않는다. 판정 결과는 어디로도 보내지 않는다.
 */
export function HelpCard() {
  const t = useTranslations("help");
  const labelId = useId();
  return (
    <div className={styles.card} role="region" aria-labelledby={labelId}>
      <span id={labelId} className={styles.eyebrow}>
        {t("label")}
      </span>
      <p className={styles.fumi}>{t("fumi")}</p>
      <p className={styles.guide}>{t("guide")}</p>
      <HelpLines />
    </div>
  );
}
