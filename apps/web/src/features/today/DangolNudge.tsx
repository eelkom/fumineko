"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useDangolStatus } from "@/entities/dangol/useDangolStatus";
import { SobaNap } from "@/entities/pet/SobaNap";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./DangolNudge.module.css";

/**
 * 첫 답장을 편 날 오늘 탭 탭 바 위에 한 번 오는 막 없는 작은 카드. 이미 단골이거나 단골인지 아직 모르면 그리지 않는다.
 * 단골 혜택 보기는 카드를 걷고 단골 창(앱은 결제 화면, 웹은 "단골은 앱에서 열려요" 시트)을 연다. 카드나 창을 닫으면 다시 오지 않는다.
 * 창이 열린 동안에는 단골이 되어도 창을 남겨 "단골이 되었어요"까지 이어지게 한다
 */
export function DangolNudge() {
  const t = useTranslations("today.dangolNudge");
  const closeNudge = useAppStore((s) => s.closeDangolNudge);
  const { status } = useDangolStatus();
  // 닫은 것을 저장하지 못해도 이 화면에서는 바로 걷는다
  const [view, setView] = useState<"card" | "door" | "closed">("card");
  const close = () => {
    setView("closed");
    void closeNudge();
  };
  if (view === "door") return <DangolDoor onClose={close} />;
  if (view === "closed" || !status || status.active) return null;
  // 카드는 탭 바 위에 떠 있으므로 그만큼 본문 끝에 빈자리를 두어 끝까지 내리면 마지막 줄이 카드 위로 올라온다
  return (
    <>
      <div className={styles.room} aria-hidden="true" />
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
    </>
  );
}
