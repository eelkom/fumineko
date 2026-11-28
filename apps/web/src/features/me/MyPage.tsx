"use client";

import { useTranslations } from "next-intl";
import { TopBar } from "@/shared/TopBar";
import { useTodayLabel } from "@/shared/useTodayLabel";
import { AccountSection } from "./AccountSection";
import { CharacterSection } from "./CharacterSection";
import { EntryListSection } from "./EntryListSection";
import { HelpSection } from "./HelpSection";
import { LicensesSection } from "./LicensesSection";
import { PlaySection } from "./PlaySection";
import { ReceivedRepliesSection } from "./ReceivedRepliesSection";
import { SettingsSection } from "./SettingsSection";
import { StreakSection } from "./StreakSection";
import styles from "./Me.module.css";

/** 마이페이지. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function MyPage() {
  const t = useTranslations("me");
  const todayLabel = useTodayLabel();
  return (
    <div className={styles.page}>
      <TopBar title={todayLabel} heading={false} />
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      <PlaySection />
      <CharacterSection />
      <StreakSection />
      <ReceivedRepliesSection />
      <EntryListSection />
      <HelpSection />
      <AccountSection />
      <SettingsSection />
      <LicensesSection />
    </div>
  );
}
