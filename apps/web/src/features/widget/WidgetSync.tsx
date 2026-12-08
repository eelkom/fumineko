"use client";

import { newsEnabled, widgetDays } from "@fumineko/domain";
import type { Locale } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import { widgetBridge } from "@/platform/widget/widgetBridge";
import { useAppStore } from "@/store/AppStoreProvider";
import { useRestedOn } from "@/store/useRestToday";
import { widgetSnapshot } from "./snapshot";

const report = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/**
 * iOS 홈 화면 위젯에 자료를 넘기는 자리. 그리는 것은 없다. 기록, 쉬기, 언어, 이름, 소식 받기, 오늘 날짜가 바뀌면
 * 오늘부터 2주 치를 다시 계산해 넘기고 위젯을 곧바로 다시 그리게 한다. 저장소를 다 읽기 전에는 넘기지 않는다. 웹 빌드는 빈 모듈을 쓴다
 */
export function WidgetSync() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const name = useCharacterName();
  const ready = useAppStore((s) => s.status === "ready");
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const timers = useAppStore((s) => s.timers);
  const today = useAppStore((s) => s.today);
  const restedOn = useRestedOn();
  const newsOn = useAppStore((s) => newsEnabled(s.profiles));
  // 마지막으로 넘긴 자료. 같은 자료면 다시 쓰지 않아 위젯을 쓸데없이 다시 그리지 않는다
  const lastSaved = useRef<string | null>(null);

  const days = useMemo(
    () => (ready ? widgetDays({ entries, segments, timers, ...(restedOn ? { restedOn } : {}) }, today) : null),
    [ready, entries, segments, timers, restedOn, today],
  );

  useEffect(() => {
    if (!days) return;
    const json = JSON.stringify(widgetSnapshot({ days, locale, t, name, newsOn }));
    if (json === lastSaved.current) return;
    lastSaved.current = json;
    widgetBridge.save(json).catch((error: unknown) => {
      // 넘기지 못했으면 다음에 같은 자료여도 다시 넘긴다. 그사이 새 자료를 넘겼으면 그대로 둔다
      if (lastSaved.current === json) lastSaved.current = null;
      report(error);
    });
  }, [days, locale, t, name, newsOn]);
  return null;
}
