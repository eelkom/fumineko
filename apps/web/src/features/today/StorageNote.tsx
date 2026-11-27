"use client";

import { useTranslations } from "next-intl";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { LazyHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import { useStartLogin } from "@/shared/useStartLogin";
import { useCanLogin, useSignedIn } from "@/store/AppStoreProvider";
import styles from "./Today.module.css";

/**
 * 오늘 화면 맨 아래 기록이 있는 곳 안내. 로그인하지 않은 동안 늘 보이고, 로그인을 쓸 수 있으면 로그인 링크가 붙는다.
 * 닫을 수 없고 눈에 띄지 않는 자리라, 쪽지 아래 권유가 쉬는 날에도 로그인할 길이 있다. 로그인하면 사라진다.
 */
export function StorageNote() {
  const t = useTranslations();
  const canLogin = useCanLogin();
  const signedIn = useSignedIn();
  if (signedIn) return null;
  return (
    <p className={styles.storageNote}>
      {t("app.browserOnly")}
      {canLogin && <LoginLink />}
    </p>
  );
}

function LoginLink() {
  const t = useTranslations("account.storage");
  const { start, inAppSheet, closeInAppSheet } = useStartLogin("storage");
  const name = useCharacterName();
  return (
    <>
      {" "}
      <button type="button" className={styles.storageLogin} onClick={start}>
        {t("login")}
      </button>
      {inAppSheet && <LazyHomeScreenSheet initial="inApp" name={name} purpose="login" onClose={closeInAppSheet} />}
    </>
  );
}
