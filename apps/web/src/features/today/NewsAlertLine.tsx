"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { setNewsAlert } from "@/entities/newsAlert/newsAlert";
import { reportError } from "@/platform/reportError";
import styles from "@/shared/keepSafe/KeepSafe.module.css";
import { useAppStore } from "@/store/AppStoreProvider";

/**
 * 앱에서 세 번째 이후로 봉투를 보낸 날 기록 지키기 안내 자리에 한 번 오는 소식 알림 물음(언제 오는지는 domain newsAlertAskDue).
 * "알려 줘요"를 누를 때만 기기의 알림 허용 창이 뜨고, 어느 쪽이든 답하면 이 기기에 남아 다시 묻지 않는다. 시각은 고르지 않는다
 */
export function NewsAlertLine() {
  const t = useTranslations("newsAlert");
  const today = useAppStore((s) => s.today);
  const [busy, setBusy] = useState(false);
  const answer = (on: boolean) => {
    setBusy(true);
    setNewsAlert(on, today)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setBusy(false));
  };
  return (
    <div className={styles.stack}>
      <p className={styles.lineText}>{t("ask")}</p>
      <div className={styles.stackActions}>
        <button type="button" className={styles.how} disabled={busy} onClick={() => answer(true)}>
          {t("yes")}
        </button>
        <button type="button" className={styles.how} disabled={busy} onClick={() => answer(false)}>
          {t("no")}
        </button>
      </div>
    </div>
  );
}
