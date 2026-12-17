"use client";

import { useEffect } from "react";
import { appIconBridge } from "@/platform/appIcon/appIconBridge";
import { billing } from "@/platform/billing/service";
import { reportError } from "@/platform/reportError";

/**
 * 단골이 끝난 기기의 앱 아이콘을 기본으로 되돌리는 자리. 그리는 것은 없다.
 * 앱을 열 때 한 번, 스토어가 단골이 아니라고 답하고 홈 화면 아이콘이 단골 아이콘이면 기본으로 바꾼다(iOS는 바로 바꾸고 알린다. Android는 앱을 나갈 때 바뀐다).
 * 스토어에 묻지 못해 단골인지 모르면 손대지 않는다. 쓰는 동안 단골이 끝나도 바로 바꾸지 않고 다음에 열 때 바꾼다. 웹 빌드는 빈 모듈을 쓴다
 */
export function ResetAppIcon() {
  useEffect(() => {
    if (!appIconBridge.available) return;
    let alive = true;
    void (async () => {
      const status = await billing.storeStatus();
      if (!alive || status === null || status.active) return;
      if ((await appIconBridge.current()) === "basic") return;
      await appIconBridge.set("basic");
    })().catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
    return () => {
      alive = false;
    };
  }, []);
  return null;
}
