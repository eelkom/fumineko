"use client";

import { useTranslations } from "next-intl";
import { TabHead } from "@/shared/ui/TabHead";
import { AccountSection } from "./AccountSection";
import { EntryListSection } from "./EntryListSection";
import { LanguageSection } from "./LanguageSection";
import { NoticeSection } from "./NoticeSection";
import { PlaySection } from "./PlaySection";
import { PolicySection } from "./PolicySection";
import { ProfileHeader } from "./ProfileHeader";
import { ReceivedRepliesSection } from "./ReceivedRepliesSection";
import { StampBookSection } from "./StampBookSection";
import styles from "./Me.module.css";

/** 마이페이지. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다 */
export function MyPage() {
  const t = useTranslations("nav");
  return (
    <div className={styles.page}>
      <TabHead title={t("me")} />
      <ProfileHeader />
      <PlaySection />
      <ReceivedRepliesSection />
      <EntryListSection />
      <AccountSection />
      <NoticeSection />
      <LanguageSection />
      <PolicySection />
      {/* 잠긴 우표첩은 가격과 함께 늘 진열하되, 힘든 밤에 찾는 받은 답장 바로 옆에는 두지 않는다 */}
      <StampBookSection />
    </div>
  );
}

