"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { appPath } from "@/shared/lib/appPaths";
import { handleBack } from "./handleBack";

/**
 * Android 앱의 뒤로 가기를 화면 규칙(`handleBack`)에 잇는다. 오늘 화면에서는 앱을 끝내지 않고 뒤로 물려, 다시 열면 그대로다.
 * 약관을 덮어 연 문서(iframe) 안에서는 바깥 화면이 받으므로 듣지 않는다. iOS에는 뒤로 가기가 없고, 웹 빌드는 빈 모듈을 쓴다
 */
export function AndroidBackButton() {
  const router = useRouter();
  const locale = useLocale();
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android" || window.parent !== window) return;
    const handle = App.addListener("backButton", () => {
      const rest = handleBack(location.pathname);
      if (rest === "home") router.push(appPath(locale, "/app"));
      if (rest === "leave") void App.minimizeApp();
    });
    return () => void handle.then((h) => h.remove());
  }, [router, locale]);
  return null;
}
