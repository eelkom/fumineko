"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { appPath } from "@/shared/lib/appPaths";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/** 일주일 예시를 오늘 화면에서 다시 본다. 오늘 화면으로 가는 링크이고 누를 때 예시를 켠다. 예시가 이미 보이는 동안에는 없다 */
export function SampleReplayLink() {
  const t = useTranslations("sample");
  const locale = useLocale();
  const shown = useAppStore((s) => s.sample !== null);
  const showSample = useAppStore((s) => s.showSample);
  if (shown) return null;
  return (
    <Link href={appPath(locale, "/app")} className={styles.textButton} onClick={showSample}>
      {t("replay")}
    </Link>
  );
}
