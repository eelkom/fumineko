"use client";

import { notesEnabled, newsEnabled, yearLettersEnabled } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { reportError } from "@/platform/reportError";
import { LanguageMenu } from "@/shared/LanguageMenu";
import { useAppStore, useCanLogin } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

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

/** 설정: 오늘의 쪽지 받기, 1년 배달 받기, 후미의 소식 받기, 언어 메뉴. 로그인을 쓸 수 없으면 기록이 저장되는 곳 안내도 여기 둔다(쓸 수 있으면 기록 지키기에 있다) */
export function SettingsSection() {
  const t = useTranslations();
  const savedNotes = useAppStore((s) => notesEnabled(s.profiles));
  const saveNotes = useAppStore((s) => s.setNotesEnabled);
  const savedLetters = useAppStore((s) => yearLettersEnabled(s.profiles));
  const saveLetters = useAppStore((s) => s.setYearLettersEnabled);
  const [notesOn, toggleNotes] = useSavedSwitch(savedNotes, saveNotes);
  const [lettersOn, toggleLetters] = useSavedSwitch(savedLetters, saveLetters);
  const savedNews = useAppStore((s) => newsEnabled(s.profiles));
  const saveNews = useAppStore((s) => s.setNewsEnabled);
  const [newsOn, toggleNews] = useSavedSwitch(savedNews, saveNews);
  // 로그인을 쓸 수 있으면 기록이 있는 곳 안내는 기록 지키기에 있다
  const showBrowserOnly = !useCanLogin();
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
          onChange={(e) => toggleNotes(e.target.checked)}
        />
        {t("me.notes")}
      </label>
      <p id="me-notes-hint" className={styles.muted}>
        {t("me.notesHint")}
      </p>
      <label className={styles.toggle}>
        <input type="checkbox" checked={lettersOn} aria-describedby="me-letters-hint" onChange={(e) => toggleLetters(e.target.checked)} />
        {t("me.yearLetters")}
      </label>
      <p id="me-letters-hint" className={styles.muted}>
        {t("me.yearLettersHint")}
      </p>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={newsOn}
          aria-describedby="me-news-hint"
          onChange={(e) => toggleNews(e.target.checked)}
        />
        {t("me.news")}
      </label>
      <p id="me-news-hint" className={styles.muted}>
        {t("me.newsHint")}
      </p>
      <LanguageMenu />
      {showBrowserOnly && <p className={styles.muted}>{t("app.browserOnly")}</p>}
    </section>
  );
}
