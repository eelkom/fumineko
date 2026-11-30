"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { LazyHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import { useBusyAction } from "@/shared/lib/useBusyAction";
import { useStartLogin } from "@/store/useStartLogin";
import { UnsyncedError } from "@/store/syncController";
import { useSignedIn, useSync } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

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
 * 기록 지키기. 로그인하지 않았으면 기록이 이 브라우저에만 있다는 안내와 Google 로그인,
 * 로그인했으면 계정(이메일 일부), 마지막으로 맞춘 시각, 로그아웃, 계정 지우기가 있다.
 * 동기화를 쓸 수 없는 곳(설정이 없거나 넣은 저장소)에서는 그리지 않는다(기록이 있는 곳 안내는 설정에 있다).
 */
export function AccountSection() {
  const t = useTranslations();
  const status = useSync((s) => s.status);
  const signedIn = useSignedIn();
  if (status === null || status === "unavailable") return null;
  return (
    <section className={styles.section} aria-labelledby="me-account">
      <h2 id="me-account" className={styles.heading}>
        {t("account.me.heading")}
      </h2>
      {signedIn ? <SignedIn /> : <Guest />}
    </section>
  );
}

function Guest() {
  const t = useTranslations("account.me");
  const { start, inAppSheet, closeInAppSheet, continueHere } = useStartLogin("me");
  const name = useCharacterName();
  return (
    <>
      <p className={styles.muted}>{t("guest")}</p>
      <button type="button" className={dialogStyles.primary} onClick={start}>
        {t("signIn")}
      </button>
      {inAppSheet && <LazyHomeScreenSheet initial="inApp" name={name} onClose={closeInAppSheet} onLoginHere={continueHere} />}
    </>
  );
}

function SignedIn() {
  const t = useTranslations("account.me");
  const locale = useLocale();
  const email = useSync((s) => s.email);
  const status = useSync((s) => s.status);
  const syncedAt = useSync((s) => s.syncedAt);
  const syncNow = useSync((s) => s.syncNow);
  const [dialog, setDialog] = useState<"signOut" | "delete" | null>(null);
  return (
    <>
      {email && <p>{t("signedInAs", { email: maskEmail(email) })}</p>}
      <p className={styles.muted} role="status">
        {status === "syncing" && t("syncing")}
        {status === "synced" && syncedAt && t("synced", { time: deviceTime(locale, syncedAt) })}
        {status === "failed" && t("failed")}
      </p>
      {status === "failed" && (
        <button type="button" className={dialogStyles.secondary} onClick={() => void syncNow?.()}>
          {t("retry")}
        </button>
      )}
      <div className={styles.accountActions}>
        <button type="button" className={dialogStyles.secondary} onClick={() => setDialog("signOut")}>
          {t("signOut")}
        </button>
        <button type="button" className={dialogStyles.secondary} onClick={() => setDialog("delete")}>
          {t("delete")}
        </button>
      </div>
      {dialog === "signOut" && <SignOutDialog onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteDialog onClose={() => setDialog(null)} />}
    </>
  );
}

function SignOutDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("account");
  const signOut = useSync((s) => s.signOut);
  const { busy, error, run } = useBusyAction(onClose);
  const message = error instanceof UnsyncedError ? t("signOut.unsynced") : error ? t("failedAction") : null;
  return (
    <Dialog title={t("signOut.title")} lead={t("signOut.lead")} error={message} onClose={onClose}>
      <button type="button" className={dialogStyles.primary} disabled={busy} onClick={() => run(signOut && (() => signOut({ keepLocal: true })))}>
        {t("signOut.keep")}
      </button>
      <button type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => run(signOut && (() => signOut({ keepLocal: false })))}>
        {t("signOut.clear")}
      </button>
      <button type="button" className={dialogStyles.secondary} onClick={onClose}>
        {t("signOut.cancel")}
      </button>
    </Dialog>
  );
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("account");
  const deleteAccount = useSync((s) => s.deleteAccount);
  const [keepLocal, setKeepLocal] = useState(true);
  const { busy, error, run } = useBusyAction(onClose);
  return (
    <Dialog title={t("delete.title")} lead={t("delete.lead")} error={error ? t("delete.failed") : null} onClose={onClose}>
      <label className={styles.toggle}>
        <input type="checkbox" checked={keepLocal} onChange={(e) => setKeepLocal(e.target.checked)} />
        {t("delete.keepLocal")}
      </label>
      <button type="button" className={dialogStyles.primary} disabled={busy} onClick={() => run(deleteAccount && (() => deleteAccount({ keepLocal })))}>
        {t("delete.confirm")}
      </button>
      <button type="button" className={dialogStyles.secondary} onClick={onClose}>
        {t("delete.cancel")}
      </button>
    </Dialog>
  );
}
