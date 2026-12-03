"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { appPath, isAppTab, type AppTab } from "@/shared/lib/appPaths";
import styles from "./BottomNav.module.css";
import { useReadingDown } from "./useReadingDown";
import { TabLink } from "./TabLink";

// 같은 웹 앱 레이아웃 아래에서 옮기므로 저장소를 다시 열지 않는다
// 아이콘은 확정 시안 그대로다: 오늘은 해, 돌아보기는 우표, 후미는 고양이 얼굴
const TABS: { key: "today" | "report" | "me"; path: AppTab; icon: ReactNode }[] = [
  {
    key: "today",
    path: "/app",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.5M12 19v2.5M2.5 12h2.5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </>
    ),
  },
  {
    key: "report",
    path: "/app/report",
    icon: (
      <>
        <rect x="5" y="4" width="14" height="16" strokeDasharray="2 1.6" />
        <rect x="8" y="7.5" width="8" height="9" />
      </>
    ),
  },
  {
    key: "me",
    path: "/app/me",
    icon: (
      <>
        <path d="M5 10 L6 3.5 L10 7" />
        <path d="M14 7 L18 3.5 L19 10" />
        <ellipse cx="12" cy="13" rx="8" ry="7" />
      </>
    ),
  },
];

/**
 * 웹 앱 아래의 내비. 지금 화면에 aria-current="page"를 단다.
 * 탭 화면에서만 보이고, 화면 이동으로 연 화면(설정, 목록)은 머리의 뒤로 버튼으로 돌아가므로 내비를 두지 않는다.
 * 아래로 읽어 내려가면 data-reading-down을 달고, 휴대폰 브라우저에서만 CSS가 그때 내비를 아래로 비킨다.
 * 손가락 탭은 click을 기다리지 않고 옮겨, 스크롤이 멈추기 전에 눌러도 한 번에 넘어간다.
 */
export function BottomNav() {
  const t = useTranslations("nav");
  const locale = useLocale();
  // [lang] 아래에서만 쓰이므로 첫 조각이 언어다
  const path = usePathname().replace(/^\/[^/]+/, "") || "/";
  const isTabScreen = isAppTab(path);
  const readingDown = useReadingDown(path, isTabScreen);
  if (!isTabScreen) return null;
  return (
    <nav aria-label={t("label")} className={styles.nav} data-reading-down={readingDown || undefined}>
      <ul className={styles.list}>
        {TABS.map((tab) => (
          <li key={tab.key}>
            <TabLink href={appPath(locale, tab.path)} current={path === tab.path} className={styles.tab}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
                {tab.icon}
              </svg>
              {t(tab.key)}
            </TabLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
