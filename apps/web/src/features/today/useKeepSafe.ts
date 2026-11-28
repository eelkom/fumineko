"use client";

import { keepSafeNotice, keepSafeQuiet, loginPromptSkipped, type KeepSafeNotice } from "@fumineko/domain";
import { useEffect, useMemo, useState } from "react";
import { analytics } from "@/platform/analytics";
import { currentKeepSafeWay, inAppLoginWorks } from "@/shared/keepSafe/keepSafe";
import { useAppStore, useCanLogin, useSignedIn, useSync } from "@/store/AppStoreProvider";

/** 이 탭에서 건너뛴 권유를 남긴 날. 분석이 같은 날 다시 그릴 때마다 쌓이지 않게 한 번만 남긴다(보인 날을 남기는 프로필과는 따로다) */
const skippedOn = new Set<string>();

/**
 * 오늘 쪽지 아래 기록 지키기 안내(규칙은 domain keepSafeNotice)와, 로그인하러 갔다가 막혀 돌아온 앱 안 브라우저의 Chrome 안내.
 * 쉬는 날(힘든 기분, 위기 신호) 때문에 권유가 오지 않은 날은, 쪽지를 펴 권유가 올 자리를 본 손님에게만 까닭 종류를 분석에 남긴다.
 */
export function useKeepSafe(noteOpened: boolean): { notice: KeepSafeNotice; loginBlocked: boolean } {
  const entries = useAppStore((s) => s.entries);
  const profiles = useAppStore((s) => s.profiles);
  const today = useAppStore((s) => s.today);
  const canLogin = useCanLogin();
  const signedIn = useSignedIn();
  // 세션을 읽기 전에는 로그인한 사람도 손님처럼 보이므로, 아는 때에만 건너뛴 권유를 센다
  const authKnown = useSync((s) => s.authKnown) === true;
  const loginFailed = useSync((s) => s.loginFailed) === true;
  // 기기는 처음 그릴 때 한 번 본다(오늘 화면은 저장소를 읽은 뒤 브라우저에서만 그려진다)
  const [device] = useState(() => {
    const way = currentKeepSafeWay();
    const inApp = way === "inApp";
    return { canHomeScreen: way !== null, inApp, inAppLogin: inApp && inAppLoginWorks(navigator.userAgent, navigator.maxTouchPoints > 1) };
  });
  const input = useMemo(() => ({ entries, profiles, today, canLogin, signedIn, ...device }), [entries, profiles, today, canLogin, signedIn, device]);
  const notice = useMemo(() => keepSafeNotice(input), [input]);
  const skipped = useMemo(() => loginPromptSkipped(input), [input]);
  const quiet = useMemo(() => keepSafeQuiet(entries, today) !== null, [entries, today]);

  useEffect(() => {
    if (skipped === null || !noteOpened || !authKnown || skippedOn.has(today)) return;
    skippedOn.add(today);
    analytics.track("login_prompt_skipped", { reason: skipped });
  }, [skipped, noteOpened, authKnown, today]);

  // 그 창에서 로그인이 되지 않는 앱 안 브라우저에서 로그인 없이 돌아왔다. 쉬는 날에는 이 안내도 쉰다
  const blockedInThisWindow = loginFailed && !signedIn && device.inApp && !device.inAppLogin && !quiet;
  return { notice, loginBlocked: blockedInThisWindow };
}
