"use client";

import { currentProfile, dangolNudgeVisible } from "@fumineko/domain";
import { billing } from "@/platform/billing/service";
import { isAppBuild } from "@/platform/buildTarget";
import { useAppStore } from "@/store/AppStoreProvider";
import { LazyDangolNudge } from "./LazyDangolNudge";

/*
 * 첫 답장 뒤 단골 카드의 규칙을 한곳에 둔다. 답장 시트를 처음 닫은 날 오고, 닫으면 다시 오지 않는다.
 * 웹과 결제할 수 있는 앱에 온다. 결제가 없는 앱(Android)과 이미 단골인 사람(다른 기기에서 산 뒤 처음 답장을 편 날)에게는 두지 않는다
 */

/** 이 판에 단골 카드가 있는가 */
const hasNudge = (): boolean => !isAppBuild || billing.available;

/** 답장 시트를 닫았다고 알린다. 첫 답장이면 그날 카드가 온다 */
export function useNoteDangolNudge(): () => void {
  const note = useAppStore((s) => s.noteDangolNudge);
  return () => {
    if (hasNudge()) void note();
  };
}

/** 오늘 단골 카드가 올 날이면 카드를 불러온다. 카드를 닫으면 다시 오지 않는다 */
export function DangolNudgeSlot() {
  const due = useAppStore((s) => hasNudge() && dangolNudgeVisible(currentProfile(s.profiles), s.today));
  return due ? <LazyDangolNudge /> : null;
}
