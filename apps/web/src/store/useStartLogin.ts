import { useState } from "react";
import { isAppBuild } from "@/platform/buildTarget";
import { reportError } from "@/platform/reportError";
import { useSync } from "@/store/AppStoreProvider";
import type { LoginScreen } from "@/store/syncController";
import { currentKeepSafeWay } from "@/shared/keepSafe/keepSafe";

/** 로그인 버튼이 먼저 여는 창. 앱은 수단 고르기(chooser), 앱 안 브라우저는 바깥 브라우저를 권하는 시트(inApp)다. 둘은 함께 열리지 않는다 */
export type LoginSheet = "chooser" | "inApp" | null;

/**
 * 로그인 버튼이 부르는 것. 앱은 수단 고르기 창을 열고, 고른 수단의 네이티브 시트로 로그인한다.
 * 보통 브라우저는 Google로 보내고, 끝나면 지금 화면으로 돌아온다.
 * 앱 안 브라우저에서는 먼저 시트를 연다. 시트는 바깥 브라우저로 여는 길과 여기서 그대로 로그인하는 길(continueHere)을 함께 준다.
 * 열린 창은 `@/entities/login/LoginSheetHost`가 그린다.
 */
export function useStartLogin(screen: LoginScreen) {
  const signIn = useSync((s) => s.signIn);
  const [sheet, setSheet] = useState<LoginSheet>(null);
  // inApp은 이동을 바꾸지 않고 분석에만 남는다
  const toGoogle = ({ inApp }: { inApp: boolean }): void => {
    signIn?.(location.href, { screen, inApp }).catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
  };
  const start = (): void => {
    if (!signIn) return;
    if (isAppBuild) setSheet("chooser");
    else if (currentKeepSafeWay() === "inApp") setSheet("inApp");
    else toGoogle({ inApp: false });
  };
  return { screen, start, sheet, closeSheet: () => setSheet(null), continueHere: () => toGoogle({ inApp: true }) };
}

export type StartLogin = ReturnType<typeof useStartLogin>;
