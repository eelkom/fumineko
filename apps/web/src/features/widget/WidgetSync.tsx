"use client";

import { currentProfile, emptyYard, firstMetOn, newsEnabled, widgetDays } from "@fumineko/domain";
import type { Locale } from "@fumineko/i18n/locales";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { useRegularStatus } from "@/entities/dangol/useRegular";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import { widgetBridge } from "@/platform/widget/widgetBridge";
import { useAppStore } from "@/store/AppStoreProvider";
import { useRestedOn } from "@/store/useRestToday";
import { widgetSnapshot } from "./snapshot";

/** 마당을 아직 연 적이 없을 때의 상태. 그릴 때마다 새로 만들지 않는다 */
const EMPTY_YARD = emptyYard();

const report = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/**
 * 앱 홈 화면 위젯에 자료를 넘기는 자리. 그리는 것은 없다. 기록, 쉬기, 언어, 이름, 소식 받기, 오늘 날짜가 바뀌면
 * 오늘부터 2주 치를 다시 계산해 넘기고 위젯을 곧바로 다시 그리게 한다. 마당, 단골 여부가 바뀌어도 다시 넘긴다.
 * 저장소를 다 읽기 전과 단골인지 아직 모르는 동안에는 넘기지 않는다(단골의 위젯이 잠깐 잠기지 않게). 웹 빌드는 빈 모듈을 쓴다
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
  const yardState = useAppStore((s) => currentProfile(s.profiles)?.yard ?? EMPTY_YARD);
  // 갱신하지 않는 단골(끝나는 체험, 해지한 구독)은 기간이 끝나는 시각부터 위젯이 잠근다
  const { regular, known, source, until } = useRegularStatus();
  const untilMs = until?.getTime() ?? null;
  // 마지막으로 넘긴 자료. 같은 자료면 다시 쓰지 않아 위젯을 쓸데없이 다시 그리지 않는다
  const lastSaved = useRef<string | null>(null);

  const days = useMemo(
    () => (ready ? widgetDays({ entries, segments, timers, ...(restedOn ? { restedOn } : {}) }, today) : null),
    [ready, entries, segments, timers, restedOn, today],
  );

  const yard = useMemo(() => ({ state: yardState, firstMet: firstMetOn(segments), entries }), [yardState, segments, entries]);

  useEffect(() => {
    if (!days || !known) return;
    const dangol = { regular, source, until: untilMs === null ? null : new Date(untilMs) };
    const json = JSON.stringify(widgetSnapshot({ days, locale, t, name, newsOn, yard, dangol }));
    if (json === lastSaved.current) return;
    lastSaved.current = json;
    widgetBridge.save(json).catch((error: unknown) => {
      // 넘기지 못했으면 다음에 같은 자료여도 다시 넘긴다. 그사이 새 자료를 넘겼으면 그대로 둔다
      if (lastSaved.current === json) lastSaved.current = null;
      report(error);
    });
  }, [days, known, locale, t, name, newsOn, yard, regular, source, untilMs]);
  return null;
}
