import { setRequestLocale } from "next-intl/server";
import { use, type ReactNode } from "react";
import { AppNotice } from "@/features/account/AppNotice";
import { ResetAppIcon } from "@/features/appIcon/ResetAppIcon";
import { LazyAccountDialogs } from "@/features/account/LazyAccountDialogs";
import { BottomNav } from "@/features/nav/BottomNav";
import { NewsAlertScheduler } from "@/features/newsAlert/NewsAlertScheduler";
import { WidgetSync } from "@/features/widget/WidgetSync";
import { WebVitals } from "@/platform/analytics/WebVitals";
import { isAppBuild } from "@/platform/buildTarget";
import { OpenWidgetLink } from "@/platform/widgetLink/OpenWidgetLink";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import styles from "./layout.module.css";

/**
 * 웹 앱의 모든 화면이 함께 쓰는 레이아웃. 화면을 옮겨도 다시 그려지지 않아 저장소와 스토어가 그대로 남는다.
 * 웹은 로그인 직후 앱 안내를 한 번 열고, 앱은 여기서 소식 알림을 걸어 두고, 홈 화면 위젯에 자료를 넘기며, 단골이 끝나면 앱 아이콘을 기본으로 되돌리고, 위젯을 눌러 열면 그 화면으로 옮긴다(웹 빌드는 모두 빈 모듈).
 * 내비는 저장소를 읽는 동안이나 읽지 못했을 때도 보이도록 스토어 밖에 둔다.
 */
export default function AppLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  setRequestLocale(use(params).lang);
  return (
    <div className={styles.shell}>
      <WebVitals />
      <OpenWidgetLink />
      <main className={styles.main}>
        <AppStoreProvider>
          {children}
          <LazyAccountDialogs />
          {!isAppBuild && <AppNotice />}
          <NewsAlertScheduler />
          <WidgetSync />
          <ResetAppIcon />
        </AppStoreProvider>
      </main>
      <BottomNav />
    </div>
  );
}
