"use client";

import type { LocalDate, Mood, NoteId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { linkColor } from "@/shared/lib/colors";
import { NamePrompt } from "./NamePrompt";
import styles from "./NoteLetterSheet.module.css";

// 카드를 그리는 코드는 엽서 화면으로 넘어갈 때 불러 편지만 읽는 사람에게 싣지 않는다
const SharePanel = dynamic(() => import("@/features/share/SharePanel"), { ssr: false });

export type LetterView = "letter" | "postcard";

export interface NoteLetterSheetProps {
  noteId: NoteId;
  /** 그날 기분. 우표 색이 된다 */
  mood: Mood;
  /** 그날 한 줄. 답장 첫 문장이 봉투 두께에만 답하고, 엽서에는 켤 때만 들어간다 */
  line?: string | undefined;
  /** 답장을 받은 날. 엽서 소인에 찍힌다 */
  localDate: LocalDate;
  /** 편지지 소인 날짜(월.일) */
  day: string;
  name: string;
  /** 아직 이름을 짓지 않았으면 서명을 눌러 이름 칸을 연다 */
  askName: boolean;
  kept: boolean;
  keeping: boolean;
  keepFailed: boolean;
  onKeep: () => void;
  /** 처음 보일 화면. 오늘 화면의 "친구에게 건네기"로 열면 엽서 화면이다 */
  initialView: LetterView;
  /** 편지지가 멈출 높이(무대 아래 끝, 화면 위에서 px) */
  top: number;
  onClose: () => void;
}

/**
 * 후미의 답장을 펴는 편지 시트. 화면 아래에서 무대 아래 끝까지 올라와 펴지고(모션은 이것 하나), 위로 무대가 보인다.
 * 안에는 소인이 걸친 기분 우표, 답장 첫 문장과 답장, 서명, 간직하기와 친구에게 건네기만 둔다.
 * 건네기를 누르면 같은 시트가 엽서 보내기 화면이 되고 ←는 편지로, X와 Esc는 시트를 닫는다.
 */
export default function NoteLetterSheet(props: NoteLetterSheetProps) {
  const { noteId, mood, line, localDate, day, name, askName, kept, keeping, keepFailed, onKeep, initialView, top, onClose } = props;
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<LetterView>(initialView);
  const [naming, setNaming] = useState(false);
  const nameId = useId();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);
  // 화면이 바뀌면 읽기 도구가 새 화면의 첫 글부터 읽도록 초점을 옮긴다
  useEffect(() => {
    (view === "letter" ? text.current : title.current)?.focus();
  }, [view]);

  const close = () => dialog.current?.close();
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) close();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      data-view={view}
      style={view === "letter" ? { top } : undefined}
      aria-label={t("note.letter", { name })}
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      <div className={styles.bar}>
        {view === "postcard" ? (
          <button type="button" className={styles.icon} aria-label={t("share.back")} onClick={() => setView("letter")}>
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12 4 L6 10 L12 16" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        ) : (
          <span className={styles.icon} />
        )}
        {view === "postcard" && (
          <h2 ref={title} tabIndex={-1} className={styles.barTitle}>
            {t("share.sheetTitle")}
          </h2>
        )}
        <button type="button" className={styles.icon} aria-label={t("note.close")} onClick={close}>
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      </div>
      {view === "letter" ? (
        <div className={styles.paper}>
          <div className={styles.stampRow} data-part="stamp">
            {kept && <span className={styles.keptStamp}>{t("note.keptStamp")}</span>}
            <Postmark office={t("note.postOffice")} day={day} />
            <i className={styles.stamp} style={{ background: linkColor(mood) }} aria-hidden="true" />
          </div>
          <p ref={text} tabIndex={-1} className={styles.text}>
            {/* 첫 문장은 봉투 겉(한 줄이 있어 도톰한지)에만 답하고, 봉투를 읽었다고 하지 않는다 */}
            <span className={styles.lead}>{line ? t("note.leadLine") : t("note.leadStamp")}</span>{" "}
            {t(`note.items.${noteId}`)}
          </p>
          {askName ? (
            <button type="button" className={styles.signButton} aria-expanded={naming} aria-controls={nameId} onClick={() => setNaming((on) => !on)}>
              <span className={styles.signName}>{t("note.sign", { name })}</span>{" "}
              <small>{t("note.nameSign")}</small>
            </button>
          ) : (
            <p className={styles.sign}>{t("note.sign", { name })}</p>
          )}
          {askName && naming && (
            <div id={nameId}>
              <NamePrompt />
            </div>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.action} aria-pressed={kept} disabled={keeping} onClick={onKeep}>
              {kept ? t("note.kept") : t("note.keep")}
            </button>
            <button type="button" className={styles.primary} onClick={() => setView("postcard")}>
              {t("note.give")}
            </button>
          </div>
          <p className={styles.keptHint} role="status">
            {kept ? t("note.keptHint") : ""}
          </p>
          {keepFailed && (
            <p className={styles.error} role="alert">
              {t("today.saveFailed")}
            </p>
          )}
        </div>
      ) : (
        <div className={styles.postcard}>
          <SharePanel noteId={noteId} localDate={localDate} line={line} mood={mood} />
        </div>
      )}
    </dialog>
  );
}

/** 우표에 걸친 둥근 소인과 물결 세 줄. 우체국 이름과 날짜(월.일) */
function Postmark({ office, day }: { office: string; day: string }) {
  return (
    <svg className={styles.postmark} viewBox="0 0 120 60" aria-hidden="true">
      <circle cx="30" cy="30" r="26" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <text x="30" y="27" textAnchor="middle" fontSize="8" fill="currentColor">
        {office}
      </text>
      <text x="30" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
        {day}
      </text>
      {[22, 30, 38].map((y) => (
        <path key={y} d={`M60 ${y} q7 -5 14 0 t14 0 t14 0 t14 0`} fill="none" stroke="currentColor" strokeWidth="1.4" />
      ))}
    </svg>
  );
}
