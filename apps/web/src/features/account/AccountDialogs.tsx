"use client";

import { LEGAL_PATHS } from "@fumineko/legal/versions";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { useBusyAction } from "@/shared/lib/useBusyAction";
import { useSync } from "@/store/AppStoreProvider";
import styles from "./AccountDialogs.module.css";

/**
 * 로그인한 뒤 사람이 골라야 동기화가 이어지는 세 경우의 창. 어느 화면에서 로그인해도 뜨도록 웹 앱 레이아웃에 둔다.
 * Esc로 닫히지 않고 버튼으로만 고른다(창만 사라지면 동기화가 멈춘 채 다시 열 길이 없다).
 * - 약관 동의 기록이 없는 계정(처음 만든 계정)이면 만 14세 이상 확인과 이용약관 동의를 받는다. 기기 기록 올리기도 같은 창에서 알려
 *   누르는 동의는 한 번이다. 동의하지 않으면 방금 만든 계정을 지우고 기기 기록은 남긴다.
 *   기기에 다른 계정의 기록이 있으면 그 기록은 이 계정에 올리지 않는다고 알린다.
 * - 계정이 비어 있으면 기기 기록을 올릴지 묻는다. 올리지 않으면 로그아웃하고 기기 기록은 그대로 둔다.
 * - 앞 계정에 올라가지 않은 기록이 이 기기에 있을 수 있으면, 지우고 이 계정으로 시작할지, 지우지 않고 로그아웃할지 묻는다. 모두 올라가 있으면 묻지 않는다.
 *   새 계정의 기록을 받지 못했을 때도, 새로 쓴 기록이 앞 계정의 것이 되지 않도록 이 창에서 멈춘다.
 */
export function AccountDialogs() {
  const status = useSync((s) => s.status);
  if (status === "needs_terms") return <TermsDialog />;
  if (status === "needs_consent") return <ConsentDialog />;
  if (status === "other_account") return <OtherAccountDialog />;
  return null;
}

function TermsDialog() {
  const t = useTranslations("account");
  const lang = useLocale();
  const agreeTerms = useSync((s) => s.agreeTerms);
  const declineTerms = useSync((s) => s.declineTerms);
  const deviceOwnedByOther = useSync((s) => s.deviceOwnedByOther);
  const [olderThan14, setOlderThan14] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const { busy, error, run: choose } = useBusyAction();
  const agree = agreeTerms && (() => agreeTerms({ ageConfirmed: olderThan14 }));
  // t.rich 태그 자리에 넣는 링크. 동의 창을 닫지 않고 읽도록 새 탭에서 연다
  const newTabLink = (path: string) =>
    function NewTabLink(chunks: ReactNode) {
      return (
        <a href={`/${lang}${path}`} target="_blank" rel="noopener">
          {chunks}
        </a>
      );
    };
  return (
    <Dialog title={t("terms.title")} lead={t(deviceOwnedByOther ? "terms.leadOtherAccount" : "terms.lead")} error={error ? t("failedAction") : null}>
      <label className={styles.check}>
        <input type="checkbox" checked={olderThan14} onChange={(e) => setOlderThan14(e.target.checked)} />
        {t("terms.age")}
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} />
        <span>{t.rich("terms.agree", { terms: newTabLink(LEGAL_PATHS.terms) })}</span>
      </label>
      <p className={styles.note}>{t.rich("terms.privacy", { privacy: newTabLink(LEGAL_PATHS.privacy) })}</p>
      <button type="button" className={dialogStyles.primary} disabled={busy || !olderThan14 || !termsAgreed} onClick={() => choose(agree)}>
        {t("terms.confirm")}
      </button>
      <button type="button" className={dialogStyles.secondary} disabled={busy} onClick={() => choose(declineTerms)}>
        {t("terms.decline")}
      </button>
      <p className={styles.note}>{t("terms.declineNote")}</p>
    </Dialog>
  );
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
