"use client";

import { currentCompanion, newsEnabled } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { rescheduleNewsAlerts, useNewsAlertVersion } from "@/entities/newsAlert/newsAlert";
import { capacitorApp } from "@/platform/appUpdate/nativeApp";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";

const report = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/**
 * 앱에서 소식 알림을 걸어 두는 자리. 그리는 것은 없다. 앱을 열 때, 앞으로 돌아올 때, 답이나 소식 받기를 바꿀 때, 오늘 소식을 열 때 다시 건다.
 * 제목은 짝꿍이 있으면 짝꿍이, 없으면 후미가 봉투를 두고 갔다는 한 줄이다. 웹 빌드는 빈 모듈을 쓴다
 */
export function NewsAlertScheduler() {
  const t = useTranslations();
  const newsOn = useAppStore((s) => newsEnabled(s.profiles));
  const companion = useAppStore((s) => currentCompanion(s.profiles));
  const version = useNewsAlertVersion();
  const title = companion ? t("newsAlert.titleFriend", { name: t(`character.${companion}`) }) : t("newsAlert.titleLead");

  // version은 효과 안에서 읽지 않는다. 답이나 오늘 소식을 연 것이 바뀌면 다시 걸게 하는 신호다
  useEffect(() => {
    const run = () => void rescheduleNewsAlerts({ newsOn, title }).catch(report);
    run();
    return capacitorApp.onForeground(run);
  }, [newsOn, title, version]);
  return null;
}
