"use client";

import { ERROR_MESSAGES } from "@fumineko/i18n/error-messages";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@fumineko/i18n/locales";
import { useEffect, useSyncExternalStore } from "react";
import { reportError } from "@/platform/reportError";

const noop = () => () => {};
const localeFromPath = (): Locale => {
  const segment = location.pathname.split("/")[1] ?? "";
  return isLocale(segment) ? segment : DEFAULT_LOCALE;
};

/** 레이아웃까지 깨졌을 때. 번역 공급자가 없으므로 주소의 언어로 오류 문구를 직접 고른다(문구 전체 대신 오류 문구만 싣는다). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  const locale = useSyncExternalStore(noop, localeFromPath, () => DEFAULT_LOCALE);
  const t = ERROR_MESSAGES[locale];
  return (
    <html lang={locale}>
      <body>
        <main role="alert">
          <h1>{t.title}</h1>
          <p>{t.body}</p>
          <button type="button" onClick={reset}>
            {t.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
