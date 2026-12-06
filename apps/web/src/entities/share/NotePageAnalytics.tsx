"use client";

import { useEffect, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { analytics } from "@/platform/analytics";
import { currentLanding, readChannel } from "@/platform/analytics/utm";

/**
 * 공유 쪽지 페이지를 연 것을 남긴다(페이지를 불러올 때마다). 그 브라우저의 첫 방문이면 처음 채널을 이 페이지에서 정해 먼저 남겨,
 * 보기 이벤트에도 실리게 한다. 그리는 것은 없다
 */
export function NotePageView() {
  useEffect(() => {
    analytics.rememberFirstTouch(readChannel(currentLanding()), "note");
    analytics.track("note_page_viewed", {});
  }, []);
  return null;
}

/** 공유 쪽지 페이지에서 앱으로 들어가는 버튼. 누르면 남긴다(화면 안 이동이라 보내기 전에 페이지가 사라지지 않는다) */
export function NotePageStartLink({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <Link href="/app" className={className} onClick={() => analytics.track("note_page_started", {})}>
      {children}
    </Link>
  );
}
