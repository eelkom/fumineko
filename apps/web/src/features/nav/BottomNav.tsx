"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { appPath, type AppScreen } from "@/shared/appPaths";
import styles from "./BottomNav.module.css";

// 같은 웹 앱 레이아웃 아래에서 옮기므로 저장소를 다시 열지 않는다
const TABS: { key: "today" | "report" | "me"; path: AppScreen; icon: string }[] = [
  { key: "today", path: "/app", icon: "M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" },
  { key: "report", path: "/app/report", icon: "M4 20h16M7 16v-4M12 16V7M17 16v-7" },
  { key: "me", path: "/app/me", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20a7 7 0 0 1 14 0" },
]

/** 웹 앱 아래의 내비. 지금 화면에 aria-current="page"를 단다 */
export function BottomNav() {
  const t = useTranslations("nav");
  const locale = useLocale();
  // [lang] 아래에서만 쓰이므로 첫 조각이 언어다
  const path = usePathname().replace(/^\/[^/]+/, "") || "/";
  return (
    <nav aria-label={t("label")} className={styles.nav}>
      <ul className={styles.list}>
        {TABS.map((tab) => (
          <li key={tab.key}>
            <Link href={appPath(locale, tab.path)} aria-current={path === tab.path ? "page" : undefined} className={styles.tab}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
                <path d={tab.icon} />
              </svg>
              {t(tab.key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
