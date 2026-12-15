"use client";

import { useEffect } from "react";
import { lazyPart } from "@/platform/lazyPart";

const load = () => import("./noticeLines");

/** 답장을 편 뒤에만 오는 안내 줄들. 오늘 화면 첫 번들에 넣지 않는다 */
export const LazyKeepSafeLine = lazyPart(() => load().then((m) => m.KeepSafeLine));
export const LazyLoginPromptLine = lazyPart(() => load().then((m) => m.LoginPromptLine));
export const LazyMoveOutLine = lazyPart<{ blocked?: boolean }>(() => load().then((m) => m.MoveOutLine));
export const LazyNewsAlertLine = lazyPart(() => load().then((m) => m.NewsAlertLine));

/** 안내가 올 수 있는 때(soon)가 되면 미리 받아, 올 때 늦게 끼어들어 아래를 밀지 않게 한다. 실패는 줄을 그릴 때 다시 받으며 알린다 */
export function usePreloadNoticeLines(soon: boolean) {
  useEffect(() => {
    if (soon) load().catch(() => undefined);
  }, [soon]);
}
