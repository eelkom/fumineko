"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSignLine } from "@/entities/pet/useSignLine";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import noteStyles from "./NoteCard.module.css";
import styles from "./EntryPanel.module.css";

/**
 * "오늘은 쉬기"를 누른 오늘. 후미는 같이 쉬자고만 말하고, 마음이 바뀌면 "기록하기"로 기분 칸을 다시 연다.
 * 펼친 쪽지와 같은 종이 모양을 쓴다.
 */
export function RestCard({ onUnrest }: { onUnrest?: () => void } = {}) {
  const t = useTranslations("today");
  const sign = useSignLine();
  const unrestToday = useAppStore((s) => s.unrestToday);
  const [failed, setFailed] = useState(false);
  const unrest = async () => {
    setFailed(false);
    try {
      await unrestToday();
      onUnrest?.();
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)));
      setFailed(true);
    }
  };
  return (
    <>
      <section className={noteStyles.wrap} aria-label={t("rest")}>
        <span className={noteStyles.eyebrow} aria-hidden="true">
          {t("restEyebrow")}
        </span>
        <div className={noteStyles.opened}>
          <p className={noteStyles.text}>{t("restTitle")}</p>
          <div className={noteStyles.signRow}>
            <p className={noteStyles.sign}>{sign}</p>
          </div>
        </div>
      </section>
      <div className={styles.restLater}>
        <p>{t("restLater")}</p>
        <button type="button" className={styles.textButton} onClick={unrest}>
          {t("restRecord")}
        </button>
      </div>
      {failed && (
        <p className={styles.error} role="alert">
          {t("saveFailed")}
        </p>
      )}
    </>
  );
}
