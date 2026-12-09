"use client";

import { returningLoginOffered } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { LoginSheetHost } from "@/entities/login/LoginSheetHost";
import { useAppStore, useCanLogin, useSignedIn, useSync } from "@/store/AppStoreProvider";
import { useStartLogin } from "@/store/useStartLogin";
import styles from "./Today.module.css";

/**
 * 첫 봉투 전 봉투 칸 아래의 작은 글자 버튼 "전에 쓰던 기록이 있어요". 로그인을 먼저 받지 않으므로 폰을 바꾸거나 다시 깐 사람이 기록을 불러오는 길이다.
 * 보일지는 domain returningLoginOffered가 정하고, 누르면 다른 로그인 버튼과 같은 길(웹은 Google, 앱은 수단 고르기)로 로그인한다.
 */
export function ReturningLoginLine() {
  const entries = useAppStore((s) => s.entries);
  const canLogin = useCanLogin();
  const signedIn = useSignedIn();
  // 로그인한 흔적이 있어 세션을 읽는 중일 때만 false다. 동기화가 없으면(undefined) 로그인할 수 없으니 이미 안다
  const authKnown = useSync((s) => s.authKnown) !== false;
  if (!returningLoginOffered({ entries, canLogin, signedIn, authKnown })) return null;
  return <ReturningLoginButton />;
}

function ReturningLoginButton() {
  const t = useTranslations("account.returning");
  const login = useStartLogin("returning");
  return (
    <div className={styles.returning}>
      <button type="button" className={styles.returningLogin} onClick={login.start}>
        {t("login")}
      </button>
      <LoginSheetHost login={login} />
    </div>
  );
}
