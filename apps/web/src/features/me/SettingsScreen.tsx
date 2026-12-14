"use client";

import { useLocale, useTranslations } from "next-intl";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { AccountSection } from "./AccountSection";
import { AnalyticsSection } from "./AnalyticsSection";
import { DangolSection } from "./DangolSection";
import { LanguageSection } from "./LanguageSection";
import { NoticeSection } from "./NoticeSection";
import { PolicySection } from "./PolicySection";
import styles from "./Settings.module.css";

/** 설정. 후미 탭 머리의 톱니로 여는 화면이고, 계정, 단골(결제할 수 있는 앱만), 알림, 언어, 개인정보, 약관과 정책 묶음이 차례로 있다 */
export function SettingsScreen() {
  const t = useTranslations("settings");
  const tApp = useTranslations("app");
  const locale = useLocale();
  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me")} backLabel={tApp("back")} />
      <div className={styles.page}>
        <AccountSection />
        <DangolSection />
        <NoticeSection />
        <LanguageSection />
        <AnalyticsSection />
        <PolicySection />
      </div>
    </>
  );
}
