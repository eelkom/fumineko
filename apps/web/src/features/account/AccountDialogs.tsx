"use client";

import { useTranslations } from "next-intl";
import { Dialog, dialogStyles } from "@/shared/Dialog";
import { useBusyAction } from "@/shared/useBusyAction";
import { useSync } from "@/store/AppStoreProvider";

/**
 * 로그인한 뒤 사람이 골라야 동기화가 이어지는 두 경우의 창. 어느 화면에서 로그인해도 뜨도록 웹 앱 레이아웃에 둔다.
 * Esc로 닫히지 않고 버튼으로만 고른다(창만 사라지면 동기화가 멈춘 채 다시 열 길이 없다).
 * - 계정이 비어 있으면 기기 기록을 올릴지 묻는다. 올리지 않으면 로그아웃하고 기기 기록은 그대로 둔다.
 * - 기기 기록의 주인이 다른 계정이면 섞지 않고, 기기 기록을 지우고 이 계정 기록을 받을지, 로그아웃할지 묻는다.
 */
export function AccountDialogs() {
  const status = useSync((s) => s.status);
  if (status === "needs_consent") return <ConsentDialog />;
  if (status === "other_account") return <OtherAccountDialog />;
  return null;
}

function ConsentDialog() {
  const t = useTranslations("account");
  const consent = useSync((s) => s.consent);
  const signOut = useSync((s) => s.signOut);
  const { busy, error, run: choose } = useBusyAction();
  const decline = signOut && (() => signOut({ keepLocal: true }));
  return (
    <Dialog title={t("consent.title")} lead={t("consent.lead")} error={error ? t("failedAction") : null}>
      <button type="button" className={dialogStyles.primary} disabled={busy} onClick={() => choose(consent)}>
        {t("consent.agree")}
      </button>
      <button type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => choose(decline)}>
        {t("consent.cancel")}
      </button>
    </Dialog>
  );
}

function OtherAccountDialog() {
  const t = useTranslations("account");
  const replace = useSync((s) => s.replaceWithAccount);
  const signOut = useSync((s) => s.signOut);
  const { busy, error, run: choose } = useBusyAction();
  const leave = signOut && (() => signOut({ keepLocal: true }));
  return (
    <Dialog title={t("otherAccount.title")} lead={t("otherAccount.lead")} error={error ? t("failedAction") : null}>
      <button type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => choose(replace)}>
        {t("otherAccount.replace")}
      </button>
      <button type="button" className={dialogStyles.primary} disabled={busy} onClick={() => choose(leave)}>
        {t("otherAccount.signOut")}
      </button>
    </Dialog>
  );
}
