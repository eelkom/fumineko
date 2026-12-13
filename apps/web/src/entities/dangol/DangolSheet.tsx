"use client";

import { useTranslations } from "next-intl";
import { LoginSheetHost } from "@/entities/login/LoginSheetHost";
import { appStoreUrl } from "@/platform/appStore";
import { Sheet } from "@/shared/ui/Sheet";
import { useCanLogin, useSignedIn } from "@/store/AppStoreProvider";
import { useStartLogin } from "@/store/useStartLogin";
import styles from "./DangolSheet.module.css";

/**
 * 웹의 단골 입구가 여는 "단골은 앱에서 열려요" 시트. 앱에서 열리는 것(매일 오는 친구, 꾸미기)과 같은 계정으로 기록이 이어진다는 것을 말하고,
 * 로그인하지 않았으면 기록을 계정에 올려 두는 Google 로그인과 앱 받기를 차례로, 로그인했으면 앱 받기만 보인다. 가격은 쓰지 않는다.
 * 앱 받기는 App Store 앱 ID가 정해졌을 때만 보인다.
 */
export function DangolSheet({ onClose, appStore = appStoreUrl() }: { onClose: () => void; appStore?: string | null }) {
  const t = useTranslations("dangol.sheet");
  const signedIn = useSignedIn();
  const canLogin = useCanLogin();
  const login = useStartLogin("dangol");
  const showLogin = canLogin && !signedIn;
  return (
    <Sheet title={t("title")} closeLabel={t("close")} onClose={onClose}>
      <p className={styles.body}>{t("body")}</p>
      {(showLogin || appStore) && (
        <ol className={styles.steps}>
          {showLogin && (
            <li className={styles.step}>
              <p className={styles.stepTitle}>{t("stepLogin")}</p>
              <button type="button" className={styles.primary} onClick={login.start} data-press>
                {t("login")}
              </button>
            </li>
          )}
          {appStore && (
            <li className={styles.step}>
              <p className={styles.stepTitle}>{t("stepApp")}</p>
              <a className={styles.secondary} href={appStore} target="_blank" rel="noreferrer" data-press>
                {t("appStore")}
              </a>
            </li>
          )}
        </ol>
      )}
      <LoginSheetHost login={login} />
    </Sheet>
  );
}
