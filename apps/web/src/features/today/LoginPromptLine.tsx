"use client";

import { currentProfile } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import styles from "@/shared/keepSafe/KeepSafe.module.css";
import { LazyHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import { useStartLogin } from "@/shared/useStartLogin";
import { useAppStore } from "@/store/AppStoreProvider";

const report = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/**
 * 펼친 쪽지 아래에 오는 로그인 권유 한 줄. 기록이 지금 어디에 있는지 밝히고, Google 로그인과 닫기가 있다.
 * 처음 보인 날을 프로필에 남겨 정한 간격 안에는 다시 오지 않는다. 닫으면 그날은 다시 보이지 않는다.
 */
export function LoginPromptLine() {
  const t = useTranslations("account.prompt");
  const shownToday = useAppStore((s) => currentProfile(s.profiles)?.loginPromptOn === s.today);
  const noteShown = useAppStore((s) => s.noteLoginPromptShown);
  const close = useAppStore((s) => s.closeLoginPrompt);
  const { start, inAppSheet, closeInAppSheet, continueHere } = useStartLogin("prompt");
  const name = useCharacterName();

  useEffect(() => {
    if (!shownToday) noteShown().catch(report);
  }, [shownToday, noteShown]);

  return (
    <div className={styles.line}>
      <span className={styles.lineText}>
        <span>{t("line")}</span>
        <span className={styles.lineWhere}>{t("where")}</span>
      </span>
      <span className={styles.lineActions}>
        <button type="button" className={styles.how} onClick={start}>
          {t("login")}
        </button>
        <button type="button" className={styles.dismiss} aria-label={t("close")} onClick={() => close().catch(report)}>
          <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      </span>
      {inAppSheet && <LazyHomeScreenSheet initial="inApp" name={name} onClose={closeInAppSheet} onLoginHere={continueHere} />}
    </div>
  );
}
