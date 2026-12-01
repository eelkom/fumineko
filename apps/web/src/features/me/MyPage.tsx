"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { appPath } from "@/shared/lib/appPaths";
import { TabHead } from "@/shared/ui/TabHead";
import { EntryListSection } from "./EntryListSection";
import { PlaySection } from "./PlaySection";
import { ProfileHeader } from "./ProfileHeader";
import { ReceivedRepliesSection } from "./ReceivedRepliesSection";
import { StampBookSection } from "./StampBookSection";
import styles from "./Me.module.css";

/** 후미 탭. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다. 머리 오른쪽 톱니가 설정 화면을 연다 */
export function MyPage() {
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  return (
    <div className={styles.page}>
      <TabHead title={t("me")} action={<SettingsLink href={appPath(locale, "/app/me/settings")} label={tSettings("title")} />} />
      <ProfileHeader />
      <PlaySection />
      <ReceivedRepliesSection />
      <EntryListSection />
      {/* 잠긴 우표첩은 가격과 함께 늘 진열하되, 힘든 밤에 찾는 받은 답장 바로 옆에는 두지 않는다 */}
      <StampBookSection />
    </div>
  );
}

/** 머리 오른쪽 톱니(누르는 영역 44) */
function SettingsLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={styles.gear} aria-label={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5 L13.6 5.2 L16.7 4.4 L17.4 7.5 L20.4 8.6 L19.4 11.6 L21.5 14 L19 16 L19.5 19.2 L16.3 19.6 L14.8 22.4 L12 21 L9.2 22.4 L7.7 19.6 L4.5 19.2 L5 16 L2.5 14 L4.6 11.6 L3.6 8.6 L6.6 7.5 L7.3 4.4 L10.4 5.2 Z" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
