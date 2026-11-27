import { useState } from "react";
import { reportError } from "@/platform/reportError";
import { useSync } from "@/store/AppStoreProvider";
import type { LoginScreen } from "@/store/syncController";
import { currentKeepSafeWay, outsideBrowserUrl } from "./keepSafe/keepSafe";

/**
 * 로그인 버튼이 부르는 것. 앱 안 브라우저에서는 Google로 보내지 않는다(Google이 막는다).
 * LINE은 바깥 브라우저로 바로 열고, 다른 앱 안 브라우저는 바깥 브라우저에서 여는 방법 시트를 연다(inAppSheet).
 * 보통 브라우저는 Google로 보내고, 끝나면 지금 화면으로 돌아온다.
 */
export function useStartLogin(screen: LoginScreen) {
  const signIn = useSync((s) => s.signIn);
  const [inAppSheet, setInAppSheet] = useState(false);
  const start = (): void => {
    if (!signIn) return;
    const inApp = currentKeepSafeWay() === "inApp";
    signIn(location.href, { screen, inApp }).catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
    if (!inApp) return;
    const outside = outsideBrowserUrl(navigator.userAgent, location.href);
    if (outside?.kind === "line") location.assign(outside.url);
    else setInAppSheet(true);
  };
  return { start, inAppSheet, closeInAppSheet: () => setInAppSheet(false) };
}
