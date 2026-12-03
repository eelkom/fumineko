"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { reportError } from "@/platform/reportError";
import { useSync } from "@/store/AppStoreProvider";
import { isWaitingForPerson } from "@/store/syncController";

const loadAccountDialogs = () => import("./AccountDialogs");
const AccountDialogs = dynamic(() => loadAccountDialogs().then((m) => m.AccountDialogs), { ssr: false });

/**
 * 웹 앱 레이아웃에 두는 계정 창의 입구. 창은 로그인한 뒤 사람이 골라야 할 때만 열리므로 첫 진입 번들에 넣지 않고,
 * 로그인하면 미리 받아 두었다가 동기화가 사람을 기다릴 때 그린다.
 */
export function LazyAccountDialogs() {
  const signedIn = useSync((s) => s.signedIn) ?? false;
  const waiting = useSync((s) => isWaitingForPerson(s.status)) ?? false;
  useEffect(() => {
    if (signedIn) loadAccountDialogs().catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
  }, [signedIn]);
  return waiting ? <AccountDialogs /> : null;
}
