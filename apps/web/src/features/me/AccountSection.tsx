"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { LoginSheetHost } from "@/entities/login/LoginSheetHost";
import { isAppBuild } from "@/platform/buildTarget";
import { appLoginMethods } from "@/platform/nativeLogin/appLoginMethods";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { legalHref } from "@/shared/lib/legalLinkOrder";
import { useBusyAction } from "@/shared/lib/useBusyAction";
import { useStartLogin } from "@/store/useStartLogin";
import { useSignedIn, useSync } from "@/store/AppStoreProvider";
import styles from "./Settings.module.css";

/**
 * 시각을 보는 기기의 시간대로 쓴다. next-intl의 formatter는 서버가 넘긴 시간대(배포 서버는 UTC)를 쓰므로,
 * 날짜가 아닌 실제 시각은 기기의 Intl로 쓴다.
 */
const deviceTime = (locale: string, iso: string) =>
  new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/** 이메일은 앞 두 글자와 도메인만 보인다 */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at < 1) return email;
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`;
}

/**
 * 설정의 계정 묶음. 로그인하지 않았으면 기록이 이 브라우저(앱은 이 기기)에만 있다는 안내와 로그인 주 버튼(웹은 Google, 앱은 수단 고르기),
 * 로그인했으면 로그인한 수단의 계정(이메일 일부)과 마지막으로 맞춘 시각, 로그아웃, 회원탈퇴, 회원탈퇴 안내 링크가 있다.
 * 동기화를 쓸 수 없는 곳(설정이 없거나 넣은 저장소)에서는 기록이 이 브라우저(앱은 이 기기)에만 있다는 안내만 둔다.
 */
export function AccountSection() {
  const t = useTranslations();
  const status = useSync((s) => s.status);
  const signedIn = useSignedIn();
  return (
    <section className={styles.group} aria-labelledby="settings-account">
      <h2 id="settings-account" className={styles.groupName}>
        {t("settings.account")}
      </h2>
      <AccountBody canSync={status !== null && status !== "unavailable"} signedIn={signedIn} />
    </section>
  );
}

function AccountBody({ canSync, signedIn }: { canSync: boolean; signedIn: boolean }) {
  const t = useTranslations("app");
  if (!canSync) return <p className={styles.text}>{t(isAppBuild ? "deviceOnly" : "browserOnly")}</p>;
  return signedIn ? <SignedIn /> : <Guest />;
}

function Guest() {
  const t = useTranslations("account.me");
  const tApp = useTranslations("account.app");
  const login = useStartLogin("me");
  return (
    <>
      <p className={styles.text}>{t(isAppBuild ? "guestApp" : "guest")}</p>
      <button type="button" className={styles.primary} onClick={login.start}>
        {isAppBuild ? tApp("login") : t("signIn")}
      </button>
      <LoginSheetHost login={login} />
    </>
  );
}

/**
 * 로그아웃은 기기 기록을 남기고 묻지 않고 바로 한다. 서버에 알리지 못해도 이 기기에서는 로그아웃되므로,
 * 알림은 로그인 상태가 그대로 남을 때만 보인다. 되돌릴 수 없는 회원탈퇴만 확인 창을 거친다
 */
function SignedIn() {
  const t = useTranslations("account.me");
  const tLegal = useTranslations("legal");
  const locale = useLocale();
  const email = useSync((s) => s.email);
  const method = useSync((s) => s.method);
  const status = useSync((s) => s.status);
  const syncedAt = useSync((s) => s.syncedAt);
  const syncNow = useSync((s) => s.syncNow);
  const signOut = useSync((s) => s.signOut);
  const signOutAction = useBusyAction();
  const onSignOut = signOut ? () => signOut({ keepLocal: true }) : null;
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <ul className={styles.rows}>
        <li className={`${styles.row} ${styles.static}`}>
          {method === "apple" ? t("apple") : t("google")}
          {email && <span className={styles.value}>{maskEmail(email)}</span>}
        </li>
        <li>
          <button type="button" className={styles.row} disabled={signOutAction.busy} onClick={() => signOutAction.run(onSignOut)}>
            {t("signOut")}
          </button>
        </li>
        <li>
          <button type="button" className={`${styles.row} ${styles.go}`} aria-haspopup="dialog" onClick={() => setDeleting(true)}>
            {t("delete")}
          </button>
        </li>
      </ul>
      <p className={styles.note} role="status">
        {status === "syncing" && t("syncing")}
        {status === "synced" && syncedAt && t("synced", { time: deviceTime(locale, syncedAt) })}
        {status === "failed" && t("failed")}
      </p>
      {status === "failed" && (
        <button type="button" className={dialogStyles.secondary} onClick={() => void syncNow?.()}>
          {t("retry")}
        </button>
      )}
      {signOutAction.error != null && (
        <p className={styles.note} role="alert">
          {t("signOutFailed")}
        </p>
      )}
      <p className={styles.note}>{t("note")}</p>
      <a className={styles.noteLink} href={legalHref(locale, "account-delete")}>
        {tLegal("accountDelete")}
      </a>
      {deleting && <DeleteDialog onClose={() => setDeleting(false)} />}
    </>
  );
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("account");
  const deleteAccount = useSync((s) => s.deleteAccount);
  const method = useSync((s) => s.method);
  // iOS 앱의 Apple 계정은 탈퇴할 때 Apple 확인 시트가 한 번 더 뜬다. Android에는 Apple 로그인이 없어 연결을 직접 끊는 곳을 알린다
  const appleNoteKey = appLoginMethods().includes("apple") ? "delete.appleLead" : "delete.appleKept";
  const appleNote = isAppBuild && method === "apple" ? t(appleNoteKey) : null;
  const [keepLocal, setKeepLocal] = useState(true);
  const { busy, error, run } = useBusyAction(onClose);
  return (
    <Dialog title={t("delete.title")} lead={appleNote ? `${t("delete.lead")} ${appleNote}` : t("delete.lead")} error={error ? t("delete.failed") : null} onClose={busy ? undefined : onClose}>
      <label className={styles.toggle}>
        <input type="checkbox" checked={keepLocal} onChange={(e) => setKeepLocal(e.target.checked)} />
        {t("delete.keepLocal")}
      </label>
      {/* 되돌릴 수 없는 일이라 안전한 쪽(취소)이 주 버튼이다 */}
      <button type="button" className={dialogStyles.primary} disabled={busy} onClick={onClose}>
        {t("delete.cancel")}
      </button>
      <button type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => run(deleteAccount && (() => deleteAccount({ keepLocal })))}>
        {t("delete.confirm")}
      </button>
    </Dialog>
  );
}
