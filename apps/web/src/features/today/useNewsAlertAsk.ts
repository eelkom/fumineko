"use client";

import { newsAlertAskDue, newsEnabled } from "@fumineko/domain";
import { useMemo } from "react";
import { useNewsAlertAnswer } from "@/entities/newsAlert/newsAlert";
import { isAppBuild } from "@/platform/buildTarget";
import { useAppStore } from "@/store/AppStoreProvider";

/**
 * 오늘 기록 지키기 안내 자리에 소식 알림 물음이 오는가. ask면 물음이 오고, answered면 오늘 답해 그 자리를 비운다(그날 기록 지키기 안내는 다음 봉투를 보낸 날로 밀린다).
 * 앱 빌드에서 소식을 받고 아직 답하지 않은 사람에게만 묻는다. 웹은 늘 null이다
 */
export function useNewsAlertAsk(): "ask" | "answered" | null {
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const newsOn = useAppStore((s) => newsEnabled(s.profiles));
  const answer = useNewsAlertAnswer();
  const due = useMemo(() => newsAlertAskDue(entries, today), [entries, today]);
  if (!isAppBuild || !due) return null;
  if (answer === null) return newsOn ? "ask" : null;
  return answer.on === today ? "answered" : null;
}
