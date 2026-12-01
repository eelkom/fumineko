"use client";

import { notesEnabled, newsEnabled } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Settings.module.css";

/** 저장하는 동안 누른 값을 먼저 보이고, 저장이 끝나면 저장된 값을 따른다(실패하면 되돌아간다). 빠르게 여러 번 눌렀으면 마지막 요청만 표시를 정리한다 */
function useSavedSwitch(saved: boolean, save: (on: boolean) => Promise<void>) {
  const [pending, setPending] = useState<boolean | null>(null);
  const latest = useRef(0);
  const toggle = (on: boolean) => {
    const request = ++latest.current;
    setPending(on);
    save(on)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => request === latest.current && setPending(null));
  };
  return [pending ?? saved, toggle] as const;
}

/** 설정의 알림 묶음: 오늘의 쪽지 받기, 후미의 소식 받기. 이름과 설명 오른쪽에 네모 스위치가 있는 줄이다 */
export function NoticeSection() {
  const t = useTranslations();
  const savedNotes = useAppStore((s) => notesEnabled(s.profiles));
  const saveNotes = useAppStore((s) => s.setNotesEnabled);
  const [notesOn, toggleNotes] = useSavedSwitch(savedNotes, saveNotes);
  const savedNews = useAppStore((s) => newsEnabled(s.profiles));
  const saveNews = useAppStore((s) => s.setNewsEnabled);
  const [newsOn, toggleNews] = useSavedSwitch(savedNews, saveNews);
  return (
    <section className={styles.group} aria-labelledby="settings-notices">
      <h2 id="settings-notices" className={styles.groupName}>
        {t("settings.notices")}
      </h2>
      <SwitchRow label={t("me.notes")} hint={t("me.notesHint")} on={notesOn} onChange={toggleNotes} />
      <SwitchRow label={t("me.news")} hint={t("me.newsHint")} on={newsOn} onChange={toggleNews} />
    </section>
  );
}

function SwitchRow({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const labelId = useId();
  const hintId = useId();
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelId} aria-describedby={hintId} className={styles.switchRow} onClick={() => onChange(!on)}>
      <span className={styles.switchText}>
        <span id={labelId}>{label}</span>
        <span id={hintId} className={styles.switchHint}>
          {hint}
        </span>
      </span>
      <span className={styles.switch} aria-hidden="true" />
    </button>
  );
}
