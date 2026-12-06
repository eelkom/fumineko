"use client";

import { useEffect } from "react";
import { REMEMBER_PARAM } from "@/i18n/cookie";
import { APP_LOCALE_MEMORY } from "./appLocale";
import { remember } from "./deviceMemory";

/**
 * 앱 빌드에서 언어 메뉴로 고른 언어를 이 기기에 남긴다. 웹은 proxy가 쿠키로 남기지만 앱에는 proxy가 없어, 다음에 켤 때 첫 파일이 이 값을 읽는다.
 * 언어 메뉴 링크의 표시(`?remember`)가 있을 때만 남기고 주소에서 뗀다. 그리는 것은 없다
 */
export function RememberAppLocale({ lang }: { lang: string }) {
  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has(REMEMBER_PARAM)) return;
    remember(APP_LOCALE_MEMORY, lang);
    url.searchParams.delete(REMEMBER_PARAM);
    history.replaceState(history.state, "", url);
  }, [lang]);
  return null;
}
