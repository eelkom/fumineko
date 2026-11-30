"use client";

import { TopBar } from "@/shared/ui/TopBar";
import { useTodayLabel } from "@/store/useTodayLabel";
import { AccountSection } from "./AccountSection";
import { EntryListSection } from "./EntryListSection";
import { PlaySection } from "./PlaySection";
import { PolicySection } from "./PolicySection";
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
      <ReceivedRepliesSection />
      <EntryListSection />
      <AccountSection />
      <SettingsSection />
      <PolicySection />
      {/* 잠긴 우표첩은 가격과 함께 늘 진열하되, 힘든 밤에 찾는 받은 답장 바로 옆에는 두지 않는다 */}
      <StampBookSection />
    </div>
  );
}
