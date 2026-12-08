"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { appPath } from "@/shared/lib/appPaths";
import { onAppUrlOpen } from "./appUrlOpen";
import { screenOfWidgetUrl } from "./widgetUrl";

/**
 * 홈 화면 위젯을 눌러 앱이 열리면 그 위젯의 화면으로 옮긴다(`fumineko://today`는 오늘, `fumineko://report`는 돌아보기).
 * 모르는 주소는 무시한다. 그리는 것은 없다. 웹 빌드는 빈 모듈(`OpenWidgetLink.web.ts`)을 쓴다
 */
export function OpenWidgetLink() {
  const router = useRouter();
  const locale = useLocale();
  useEffect(
    () =>
      onAppUrlOpen((url) => {
        const screen = screenOfWidgetUrl(url);
        if (screen) router.push(appPath(locale, screen));
      }),
    [router, locale],
  );
  return null;
}
