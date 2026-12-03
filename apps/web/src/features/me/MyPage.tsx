"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { appPath } from "@/shared/lib/appPaths";
import { TabHead } from "@/shared/ui/TabHead";
import { GuestLine } from "./GuestLine";
import { MyRecordsSection } from "./MyRecordsSection";
import { PlaySection } from "./PlaySection";
import { ProfileHeader } from "./ProfileHeader";
import { StampBookSection } from "./StampBookSection";
import styles from "./Me.module.css";
import { SCREEN_LINK } from "@/shared/lib/screenMotion";

/**
 * 후미 탭. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다. 머리 오른쪽 톱니가 설정 화면을 연다.
 * 위에서부터 소개, 로그인 전 한 줄, 같이 놀기, 내 기록, 우표첩이다.
 */
export function MyPage() {
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  return (
    <div className={styles.page}>
      <TabHead title={t("me")} action={<SettingsLink href={appPath(locale, "/app/me/settings")} label={tSettings("title")} />} />
      <ProfileHeader />
      <GuestLine />
      <PlaySection />
      {/* 받은 답장은 따로 여는 화면이라 결제 안내가 없는 그 화면에서 읽고, 잠긴 우표첩은 탭 맨 아래에 늘 진열한다 */}
      <MyRecordsSection />
      <StampBookSection />
    </div>
  );
}

/** 머리 오른쪽 톱니(누르는 영역 44) */
function SettingsLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={styles.gear} aria-label={label} transitionTypes={SCREEN_LINK.push} data-press>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5 L13.6 5.2 L16.7 4.4 L17.4 7.5 L20.4 8.6 L19.4 11.6 L21.5 14 L19 16 L19.5 19.2 L16.3 19.6 L14.8 22.4 L12 21 L9.2 22.4 L7.7 19.6 L4.5 19.2 L5 16 L2.5 14 L4.6 11.6 L3.6 8.6 L6.6 7.5 L7.3 4.4 L10.4 5.2 Z" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
