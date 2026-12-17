"use client";

import { DANGOL_TRIAL_DAYS } from "@fumineko/contracts/billing";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LoginSheetHost } from "@/entities/login/LoginSheetHost";
import { storeInText } from "@/platform/shell";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { useCanLogin, useSignedIn } from "@/store/AppStoreProvider";
import { useStartLogin } from "@/store/useStartLogin";
import type { Purchased } from "./paywallModel";
import styles from "./Welcome.module.css";

/**
 * 결제가 끝난 순간의 "단골이 되었어요" 창(Figma 256:24000). 체험이면 무료로 지내는 날 수, 결제되는 날과 가격, 체험 중 해지하면 결제되지 않는다는 것을 말한다.
 * 로그인하지 않았으면 폰을 바꿔도 마당이 이어진다는 한 줄과 로그인 버튼을 더한다. 마당으로 가기는 창을 닫고 후미네 마당으로 간다.
 */
export function Welcome({ done, onClose }: { done: Purchased; onClose: () => void }) {
  const t = useTranslations("dangol.welcome");
  const locale = useLocale();
  const signedIn = useSignedIn();
  const canLogin = useCanLogin();
  const login = useStartLogin("dangol");
  const showLogin = canLogin && !signedIn;
  const router = useRouter();
  const pathname = usePathname();
  const yard = `/${locale}/app/me`;
  const toYard = () => {
    onClose();
    if (pathname.replace(/\/$/, "") !== yard) router.push(yard);
  };
  const lead = leadOf(done, (key, values) => t(key, values), locale);
  return (
    <>
      <Dialog title={t("title")} lead={lead} onClose={onClose}>
        {showLogin && <p className={styles.login}>{t("login")}</p>}
        <button type="button" className={dialogStyles.primary} onClick={toYard}>
          {t("toYard")}
        </button>
        {showLogin && (
          <button type="button" className={dialogStyles.secondary} onClick={login.start}>
            {t("loginCta")}
          </button>
        )}
      </Dialog>
      <LoginSheetHost login={login} />
    </>
  );
}

/** 성공 창 안내. 체험이면 결제되는 날과 가격, 평생이면 다시 결제하지 않음, 그 밖의 구독은 해지 경로를 말한다 */
function leadOf({ status, offer }: Purchased, t: (key: string, values?: Record<string, string | number>) => string, locale: string): string {
  if (status.trialEndsAt !== null) {
    const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(status.trialEndsAt);
    return t("trial", { days: DANGOL_TRIAL_DAYS, date, price: offer.priceString });
  }
  if (offer.plan === "lifetime") return t("lifetime");
  return t("subscribed", { store: storeInText() });
}
