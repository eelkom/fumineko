"use client";

import { useTranslations } from "next-intl";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { LazyHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import { useCanLogin, useSignedIn, useSync } from "@/store/AppStoreProvider";
import { useStartLogin } from "@/store/useStartLogin";
import styles from "./Me.module.css";

/**
 * 로그인하지 않은 사람에게만 후미 탭 소개 아래 오는 크림 한 줄: 기록이 이 브라우저에만 있다는 말과 "로그인하고 지키기".
 * 창을 띄우지 않는 화면 안 한 줄이고, 누르면 설정의 Google로 로그인과 같은 길로 로그인한다. 로그인을 쓸 수 없는 곳에서는 없다.
 * 로그인한 흔적이 있으면 세션을 읽기 전까지 손님인지 모르므로, 손님으로 확인된 뒤에만 보인다.
 */
export function GuestLine() {
  const canLogin = useCanLogin();
  const signedIn = useSignedIn();
  const authKnown = useSync((s) => s.authKnown) === true;
  if (!canLogin || !authKnown || signedIn) return null;
  return <GuestLineBody />;
}

function GuestLineBody() {
  const t = useTranslations("me");
  const { start, inAppSheet, closeInAppSheet, continueHere } = useStartLogin("me");
  const name = useCharacterName();
  return (
    <div className={styles.guestLine}>
      <p>{t("guestLine")}</p>
      <button type="button" className={styles.guestLogin} onClick={start}>
        {t("guestLogin")}
      </button>
      {inAppSheet && <LazyHomeScreenSheet initial="inApp" name={name} onClose={closeInAppSheet} onLoginHere={continueHere} />}
    </div>
  );
}
