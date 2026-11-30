import { setRequestLocale } from "next-intl/server";
import { use, type ReactNode } from "react";
import { AccountDialogs } from "@/features/account/AccountDialogs";
import { BottomNav } from "@/features/nav/BottomNav";
import { WebVitals } from "@/platform/analytics/WebVitals";
import { AppHomeLegalLinks } from "@/shared/ui/LegalLinks";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import styles from "./layout.module.css";

/**
 * 웹 앱의 모든 화면이 함께 쓰는 레이아웃. 화면을 옮겨도 다시 그려지지 않아 저장소와 스토어가 그대로 남는다.
 * 내비는 저장소를 읽는 동안이나 읽지 못했을 때도 보이도록 스토어 밖에 둔다.
 */
export default function AppLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <div className={styles.shell}>
      <WebVitals />
      <main className={styles.main}>
        <AppStoreProvider>
          {children}
          <AccountDialogs />
        </AppStoreProvider>
        <AppHomeLegalLinks />
      </main>
      <BottomNav />
    </div>
  );
}
