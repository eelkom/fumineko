"use client";

import { notesEnabled } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { reportError } from "@/platform/reportError";
import { LanguageMenu } from "@/shared/LanguageMenu";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

/** 설정: 오늘의 쪽지 받기, 언어 메뉴, 기록이 저장되는 곳 안내 */
export function SettingsSection() {
  const t = useTranslations();
  const saved = useAppStore((s) => notesEnabled(s.profiles));
  const setNotesEnabled = useAppStore((s) => s.setNotesEnabled);
  // 저장하는 동안 누른 값을 먼저 보이고, 저장이 끝나면 저장된 값을 따른다(실패하면 되돌아간다)
  const [pending, setPending] = useState<boolean | null>(null);
  const latest = useRef(0);
  const notesOn = pending ?? saved;
  const toggle = (on: boolean) => {
    const request = ++latest.current;
    setPending(on);
    setNotesEnabled(on)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      // 빠르게 여러 번 눌렀으면 마지막 요청만 표시를 정리한다
      .finally(() => request === latest.current && setPending(null));
  };
  return (
    <section className={styles.section} aria-labelledby="me-settings">
      <h2 id="me-settings" className={styles.heading}>
        {t("me.settings")}
      </h2>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={notesOn}
          aria-describedby="me-notes-hint"
          onChange={(e) => toggle(e.target.checked)}
        />
        {t("me.notes")}
      </label>
      <p id="me-notes-hint" className={styles.muted}>
        {t("me.notesHint")}
      </p>
      <LanguageMenu />
      <p className={styles.muted}>{t("app.browserOnly")}</p>
    </section>
  );
}
