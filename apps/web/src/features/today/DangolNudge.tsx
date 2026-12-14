"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useAppStore } from "@/store/AppStoreProvider";
import { SobaNap } from "@/entities/pet/SobaNap";
import styles from "./DangolNudge.module.css";

/**
 * 첫 답장을 편 날 오늘 탭 탭 바 위에 한 번 오는 막 없는 작은 카드. 단골 혜택 보기는 단골 창(앱은 결제 화면, 웹은 "단골은 앱에서 열려요" 시트)을 열고,
 * ✕를 누르거나 시트를 닫으면 다시 오지 않는다
 */
export function DangolNudge() {
  const t = useTranslations("today.dangolNudge");
  const closeNudge = useAppStore((s) => s.closeDangolNudge);
  // 닫은 것을 저장하지 못해도 이 화면에서는 바로 걷는다
  const [view, setView] = useState<"card" | "door" | "closed">("card");
  const close = () => {
    setView("closed");
    void closeNudge();
  };
  if (view === "closed") return null;
  if (view === "door") return <DangolDoor onClose={close} />;
  return (
    <aside className={styles.card} aria-label={t("title")}>
      <div className={styles.art} aria-hidden="true">
        <SobaNap />
      </div>
      <div className={styles.text}>
        <p className={styles.title}>{t("title")}</p>
        <p className={styles.body}>{t("body")}</p>
        <button type="button" className={styles.cta} onClick={() => setView("door")} data-press>
          {t("cta")}
        </button>
      </div>
      <button type="button" className={styles.close} onClick={close} aria-label={t("close")} data-press>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M2 2l10 10M12 2L2 12" />
        </svg>
      </button>
    </aside>
  );
}
