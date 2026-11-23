"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { reportError } from "@/platform/reportError";
import styles from "./page.module.css";

/** 화면 하나가 깨져도 언어 레이아웃은 남고, 기록이 안전하다는 것과 다시 시도할 길을 보인다. */
export default function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("error");
  useEffect(() => reportError(error), [error]);
  return (
    <main className={styles.column} role="alert">
      <h1 className={styles.brand}>{t("title")}</h1>
      <p className={styles.muted}>{t("body")}</p>
      <button type="button" onClick={reset}>
        {t("retry")}
      </button>
    </main>
  );
}
