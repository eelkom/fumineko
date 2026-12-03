"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import { appPath } from "@/shared/lib/appPaths";
import { useAppStore } from "@/store/AppStoreProvider";
import { entriesNewestFirst, repliesOnScreen } from "./selectors";
import styles from "./Me.module.css";
import { SCREEN_LINK } from "@/shared/lib/screenMotion";

/** 후미 탭 내 기록: 받은 답장(간직한 장 수)과 보낸 봉투(통 수) 줄. 누르면 그 목록 화면으로 간다 */
export function MyRecordsSection() {
  const t = useTranslations("me");
  const locale = useLocale();
  const entries = useAppStore((s) => s.entries);
  // 두 목록 화면과 같은 규칙으로 센다
  const replies = useMemo(() => repliesOnScreen(entries).length, [entries]);
  const envelopes = useMemo(() => entriesNewestFirst(entries).length, [entries]);
  return (
    <section className={styles.section} aria-labelledby="me-records">
      <h2 id="me-records" className={styles.heading}>
        {t("records")}
      </h2>
      <ul className={styles.recordRows}>
        <li>
          <Link href={appPath(locale, "/app/me/replies")} className={styles.recordRow} transitionTypes={SCREEN_LINK.push} data-press>
            <span>{t("replies")}</span> <span className={styles.recordValue}>{t("repliesCount", { n: replies })}</span>
          </Link>
        </li>
        <li>
          <Link href={appPath(locale, "/app/me/envelopes")} className={styles.recordRow} transitionTypes={SCREEN_LINK.push} data-press>
            <span>{t("entries")}</span> <span className={styles.recordValue}>{t("entriesCount", { n: envelopes })}</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
