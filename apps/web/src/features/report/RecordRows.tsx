"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import { appPath } from "@/shared/lib/appPaths";
import { useAppStore } from "@/store/AppStoreProvider";
import { entriesNewestFirst, repliesOnScreen } from "./recordSelectors";
import styles from "./Records.module.css";

/** 돌아보기 맨 아래: 받은 답장(간직한 장 수)과 보낸 봉투(통 수) 줄. 누르면 그 목록 화면으로 간다 */
export function RecordRows() {
  const t = useTranslations("me");
  const locale = useLocale();
  const entries = useAppStore((s) => s.entries);
  // 두 목록 화면과 같은 규칙으로 센다
  const replies = useMemo(() => repliesOnScreen(entries).length, [entries]);
  const envelopes = useMemo(() => entriesNewestFirst(entries).length, [entries]);
  return (
    <nav className={styles.recordNav} aria-label={t("records")}>
      <ul className={styles.recordRows}>
        <li>
          <Link href={appPath(locale, "/app/me/replies")} className={styles.recordRow} data-press>
            <span>{t("replies")}</span> <span className={styles.recordValue}>{t("repliesCount", { n: replies })}</span>
          </Link>
        </li>
        <li>
          <Link href={appPath(locale, "/app/me/envelopes")} className={styles.recordRow} data-press>
            <span>{t("entries")}</span> <span className={styles.recordValue}>{t("entriesCount", { n: envelopes })}</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
