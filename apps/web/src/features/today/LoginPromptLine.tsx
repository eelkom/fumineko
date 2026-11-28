"use client";

import { currentProfile, loginPromptAttempt } from "@fumineko/domain";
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
 * 펼친 쪽지 아래에 오는 로그인 권유 한 줄. 첫 권유는 1년 뒤 편지를, 두 번째부터는 지금까지의 편지를 말하고, Google 로그인과 괜찮아요가 있다.
 * 처음 보인 날을 프로필에 남겨 정한 간격 안에는 다시 오지 않는다. 괜찮아요를 누르면 그날은 다시 보이지 않는다.
 */
export function LoginPromptLine() {
  const t = useTranslations("account.prompt");
  const shownToday = useAppStore((s) => currentProfile(s.profiles)?.loginPromptOn === s.today);
  // 첫 권유는 1년 뒤 편지를, 두 번째부터는 지금까지의 편지를 말한다
  const isFirstAttempt = useAppStore((s) => loginPromptAttempt(currentProfile(s.profiles), s.today) === 1);
  const noteShown = useAppStore((s) => s.noteLoginPromptShown);
  const close = useAppStore((s) => s.closeLoginPrompt);
  const { start, inAppSheet, closeInAppSheet, continueHere } = useStartLogin("prompt");
  const name = useCharacterName();

  useEffect(() => {
    if (!shownToday) noteShown().catch(report);
  }, [shownToday, noteShown]);

  return (
    <div className={styles.stack}>
      <p className={styles.lineText}>{isFirstAttempt ? t("line") : t("lineAgain")}</p>
      <div className={styles.stackActions}>
        <button type="button" className={styles.how} onClick={start}>
          {t("login")}
        </button>
        <button type="button" className={styles.how} onClick={() => close().catch(report)}>
          {t("close")}
        </button>
      </div>
      {inAppSheet && <LazyHomeScreenSheet initial="inApp" name={name} onClose={closeInAppSheet} onLoginHere={continueHere} />}
    </div>
  );
}
