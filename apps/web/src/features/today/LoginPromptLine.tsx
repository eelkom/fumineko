"use client";

import { currentProfile } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { LoginSheetHost } from "@/entities/login/LoginSheetHost";
import { isAppBuild } from "@/platform/buildTarget";
import { reportError } from "@/platform/reportError";
import styles from "@/shared/keepSafe/KeepSafe.module.css";
import { useStartLogin } from "@/store/useStartLogin";
import { useAppStore } from "@/store/AppStoreProvider";

const report = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/**
 * 펼친 쪽지 아래(쪽지를 끈 사람은 쪽지 자리)에 오는 로그인 권유 한 줄. 1년 배달이 화면에 없어 첫 권유부터 지금까지의 편지를 말하고, 로그인(웹은 Google, 앱은 수단 고르기)과 괜찮아요가 있다.
 * 처음 보인 날을 프로필에 남겨 정한 간격 안에는 다시 오지 않는다. 괜찮아요를 누르면 그날은 다시 보이지 않는다.
 */
export function LoginPromptLine() {
  const t = useTranslations("account.prompt");
  const tApp = useTranslations("account.app");
  const shownToday = useAppStore((s) => currentProfile(s.profiles)?.loginPromptOn === s.today);
  const noteShown = useAppStore((s) => s.noteLoginPromptShown);
  const close = useAppStore((s) => s.closeLoginPrompt);
  const login = useStartLogin("prompt");

  useEffect(() => {
    if (!shownToday) noteShown().catch(report);
  }, [shownToday, noteShown]);

  return (
    <div className={styles.stack}>
      <p className={styles.lineText}>{t("lineAgain")}</p>
      <div className={styles.stackActions}>
        <button type="button" className={styles.how} onClick={login.start}>
          {isAppBuild ? tApp("login") : t("login")}
        </button>
        <button type="button" className={styles.how} onClick={() => close().catch(report)}>
          {t("close")}
        </button>
      </div>
      <LoginSheetHost login={login} />
    </div>
  );
}
