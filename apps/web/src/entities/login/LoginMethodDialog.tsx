"use client";

import { useTranslations } from "next-intl";
import { OPERATOR } from "@fumineko/legal/operator";
import { appLoginMethods } from "@/platform/nativeLogin/appLoginMethods";
import type { LoginMethod } from "@/platform/supabase/types";
import { reportError } from "@/platform/reportError";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { useBusyAction } from "@/shared/lib/useBusyAction";
import { useSync } from "@/store/AppStoreProvider";
import type { LoginScreen } from "@/store/syncController";
import styles from "./LoginMethodDialog.module.css";

/**
 * 앱에서 로그인을 누르면 뜨는 수단 고르기 창. 웹에서 쓰던 계정으로 로그인하면 기록이 이어진다는 한 줄과,
 * 이 기기에서 지난번에 쓴 수단 표시가 있다. Apple 로그인이 없는 기기(Android)에서는 Apple로 쓰던 기록을 메일로 옮기는 길을 알린다. 고르면 네이티브 시트가 뜨고, 로그인하거나 시트를 닫으면 창도 닫힌다.
 * 실패하면 창 안에 알리고 오류를 보고한다.
 */
export function LoginMethodDialog({ screen, onClose }: { screen: LoginScreen; onClose: () => void }) {
  const t = useTranslations("account.app");
  const signIn = useSync((s) => s.signIn);
  const last = useSync((s) => s.lastMethod) ?? null;
  const methods = appLoginMethods();
  const hasApple = methods.includes("apple");
  const { busy, error, run } = useBusyAction(onClose);
  const choose = (method: LoginMethod) =>
    run(
      signIn &&
        (async () => {
          try {
            await signIn(location.href, { screen, inApp: false, method });
          } catch (e) {
            reportError(e instanceof Error ? e : new Error(String(e)));
            throw e;
          }
        }),
    );
  return (
    <Dialog title={t("title")} lead={t("continues")} error={error ? t("failed") : null} onClose={busy ? undefined : onClose}>
      {methods.map((method) => (
        <button key={method} type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => void choose(method)}>
          {t(method)}
          {last === method && <span className={styles.last}>{t("last")}</span>}
        </button>
      ))}
      {!hasApple && (
        <p className={styles.move}>{t.rich("moveFromApple", { email: OPERATOR.contact, mail: (chunks) => <a href={`mailto:${OPERATOR.contact}`}>{chunks}</a> })}</p>
      )}
      <button type="button" className={styles.close} disabled={busy} onClick={onClose}>
        {t("close")}
      </button>
    </Dialog>
  );
}
