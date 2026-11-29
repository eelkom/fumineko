"use client";

import { LegalLinks } from "@/shared/LegalLinks";
import { TopBar } from "@/shared/TopBar";
import { useTodayLabel } from "@/shared/useTodayLabel";
import { AccountSection } from "./AccountSection";
import { CharacterSection } from "./CharacterSection";
import { EntryListSection } from "./EntryListSection";
import { HelpSection } from "./HelpSection";
import { LicensesSection } from "./LicensesSection";
import { PlaySection } from "./PlaySection";
import { ProfileHeader } from "./ProfileHeader";
import { ReceivedRepliesSection } from "./ReceivedRepliesSection";
import { SettingsSection } from "./SettingsSection";
import { StampBookSection } from "./StampBookSection";
import styles from "./Me.module.css";

/** 마이페이지. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function MyPage() {
  const todayLabel = useTodayLabel();
  return (
    <div className={styles.page}>
      <TopBar title={todayLabel} heading={false} />
      <ProfileHeader />
      <PlaySection />
      <CharacterSection />
      <ReceivedRepliesSection />
      <EntryListSection />
      <HelpSection />
      <AccountSection />
      <SettingsSection />
      {/* 잠긴 우표첩은 가격과 함께 늘 진열하되, 힘든 밤에 찾는 받은 답장과 힘들 때 칸 바로 옆에는 두지 않는다 */}
      <StampBookSection />
      <LicensesSection />
      <LegalLinks />
    </div>
  );
}
