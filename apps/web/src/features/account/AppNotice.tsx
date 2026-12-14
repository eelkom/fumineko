"use client";

import { appNoticeDue, currentProfile } from "@fumineko/domain";
import { useEffect, useState } from "react";
import { LazyAppNoticeSheet } from "@/entities/dangol/LazyAppNoticeSheet";
import { appStoreUrl } from "@/platform/appStore";
import { useAppStore, useSync } from "@/store/AppStoreProvider";

/**
 * 로그인 직후 앱 안내를 열어 둘지. 올 차례에 처음 열리는 순간을 고정해, 본 날을 프로필에 남겨 올 차례가 지나도 닫을 때까지 열어 둔다
 */
function useAppNoticeOpen(ready: boolean): { open: boolean; close: () => void } {
  const due = useAppStore((s) => appNoticeDue(currentProfile(s.profiles)));
  const note = useAppStore((s) => s.noteAppNoticeShown);
  const [phase, setPhase] = useState<"waiting" | "open" | "closed">("waiting");
  if (phase === "waiting" && ready && due) setPhase("open");
  useEffect(() => {
    if (phase === "open") void note();
  }, [phase, note]);
  return { open: phase === "open", close: () => setPhase("closed") };
}

/**
 * 웹에서 로그인을 마치고 동기화까지 끝나면 앱 안내 시트를 한 번 연다. 본 날을 프로필에 남겨 다른 기기와 다음 로그인에는 다시 오지 않는다.
 * App Store 앱 ID가 아직 없으면 열지 않는다. 앱 빌드는 레이아웃이 이 안내를 두지 않는다
 */
export function AppNotice({ url = appStoreUrl() }: { url?: string | null }) {
  const completed = useSync((s) => s.loginCompleted && s.status === "synced") ?? false;
  const { open, close } = useAppNoticeOpen(url !== null && completed);
  return open && url !== null ? <LazyAppNoticeSheet url={url} onClose={close} /> : null;
}
