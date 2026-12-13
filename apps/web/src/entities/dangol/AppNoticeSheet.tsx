"use client";

import { useTranslations } from "next-intl";
import { Sheet } from "@/shared/ui/Sheet";
import { GetApp } from "./GetApp";
import styles from "./DangolSheet.module.css";

/** 웹에서 로그인한 직후 한 번 오는 앱 안내. 같은 계정으로 앱에서 기록이 이어지고 앱에서만 되는 것이 있다고 말하고 앱 받기를 둔다 */
export function AppNoticeSheet({ url, onClose }: { url: string; onClose: () => void }) {
  const t = useTranslations("dangol.appNotice");
  return (
    <Sheet title={t("title")} closeLabel={t("close")} onClose={onClose}>
      <p className={styles.body}>{t("body")}</p>
      <div className={styles.steps}>
        <GetApp url={url} />
      </div>
    </Sheet>
  );
}
