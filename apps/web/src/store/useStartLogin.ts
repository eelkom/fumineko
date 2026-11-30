import { useState } from "react";
import { reportError } from "@/platform/reportError";
import { useSync } from "@/store/AppStoreProvider";
import type { LoginScreen } from "@/store/syncController";
import { currentKeepSafeWay } from "@/shared/keepSafe/keepSafe";

/**
 * 로그인 버튼이 부르는 것. 보통 브라우저는 Google로 보내고, 끝나면 지금 화면으로 돌아온다.
 * 앱 안 브라우저에서는 먼저 시트를 연다(inAppSheet). 시트는 바깥 브라우저로 여는 길과 여기서 그대로 로그인하는 길(continueHere)을 함께 준다.
 */
export function useStartLogin(screen: LoginScreen) {
  const signIn = useSync((s) => s.signIn);
  const [inAppSheet, setInAppSheet] = useState(false);
  // inApp은 이동을 바꾸지 않고 분석에만 남는다
  const toGoogle = ({ inApp }: { inApp: boolean }): void => {
    signIn?.(location.href, { screen, inApp }).catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
  };
  const start = (): void => {
    if (!signIn) return;
    if (currentKeepSafeWay() === "inApp") setInAppSheet(true);
    else toGoogle({ inApp: false });
  };
  return { start, inAppSheet, closeInAppSheet: () => setInAppSheet(false), continueHere: () => toGoogle({ inApp: true }) };
}
