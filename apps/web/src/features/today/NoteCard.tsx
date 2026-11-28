"use client";

import { localDateToDate, shouldAskName, type LocalDate, type NoteId } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import { linkColor } from "@/shared/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { PotePostmark } from "./FriendTrace";
import { NamePrompt } from "./NamePrompt";
import { entryOn } from "./selectors";
import styles from "./NoteCard.module.css";

// 카드를 그리는 코드는 공유를 누를 때 불러 첫 진입 번들에 넣지 않는다
const SharePanel = dynamic(() => import("@/features/share/SharePanel"), { ssr: false });

/**
 * 오늘의 쪽지. 카드 자체가 가운데 접힌 종이이고 오른쪽 접힘선 위에 그날 기분 색 봉인이 있다. 하루 기록을 마치면 접힌 쪽지가 오고, 누르면 펴진다.
 * 펼친 쪽지 맨 아래 한 줄에서 간직하기와 공유하기를 고른다. 쪽지는 기록에서 파생하고 저장하지 않는다(오늘 화면이 고른다).
 * 펼친 상태는 오늘 화면이 들고 있어 새로 고치면 다시 접힌다. 이 탭에서 기록해 막 도착했으면 화면 안으로 데려온다.
 */
export function NoteCard(props: { noteId: NoteId; today: LocalDate; opened: boolean; onOpen: () => void; arrivedSeq: number; postmark?: boolean }) {
  const { noteId, today, opened, onOpen, arrivedSeq, postmark = false } = props;
  const t = useTranslations("note");
  const tShare = useTranslations("share");
  const tToday = useTranslations("today");
  const tFriend = useTranslations("friendTrace");
  const tChar = useTranslations("character");
  const format = useFormatter();
  const name = useCharacterName();
  const askName = useAppStore((s) => shouldAskName(s.profiles));
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const [sharing, setSharing] = useState(false);
  const shareId = useId();
  // 간직하기는 쓰는 동안 다시 누르지 못하게 막고, 쓰지 못하면 알린다
  const [keeping, setKeeping] = useState(false);
  const [keepFailed, setKeepFailed] = useState(false);
  const entries = useAppStore((s) => s.entries);
  const keepNote = useAppStore((s) => s.keepNote);
  const entry = useMemo(() => entryOn(entries, today), [entries, today]);
  // 포테 소인 안의 날짜(월.일)
  const postmarkDay = `${today.slice(5, 7)}.${today.slice(8)}`;
  const date = format.dateTime(localDateToDate(today), { month: "long", day: "numeric" });

  useEffect(() => {
    if (arrivedSeq) box.current?.scrollIntoView?.({ block: "nearest" });
  }, [arrivedSeq]);

  const open = () => {
    onOpen();
    // 펼친 뒤 읽기 도구가 쪽지 글을 바로 읽도록 초점을 옮긴다. 누른 단추가 사라져 초점이 갈 곳을 잃었을 때만 옮기고,
    // 그 사이 사용자가 이름 칸 같은 다른 곳을 눌렀으면 빼앗지 않는다
    requestAnimationFrame(() => {
      const focusLost = document.activeElement === null || document.activeElement === document.body;
      if (focusLost) text.current?.focus();
    });
  };
  const toggleKept = async () => {
    if (!entry || keeping) return;
    setKeeping(true);
    setKeepFailed(false);
    try {
      const result = await keepNote(entry.id, !entry.noteKept);
      if (!result.ok) setKeepFailed(true);
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)));
      setKeepFailed(true);
    } finally {
      setKeeping(false);
    }
  };
  // 이 탭에서 막 기록해 접힌 채 도착한 쪽지만 내려앉는 모션을 탄다
  const arrivedFolded = arrivedSeq > 0 && !opened;
  return (
    <div ref={box} className={opened ? styles.wrap : styles.wrapFolded} data-arrived={arrivedFolded ? arrivedSeq : undefined} role="region" aria-label={t("label")}>
      {!opened && entry && <i className={styles.seal} style={{ background: linkColor(entry.mood) }} aria-hidden="true" />}
      <span className={styles.eyebrow} aria-hidden="true">
        {t("eyebrow")}
      </span>
      {opened ? (
        <div className={styles.opened}>
          <p ref={text} tabIndex={-1} className={styles.text}>
            {/* 첫 문장은 봉투 겉(한 줄이 있어 도톰한지)에만 답하고, 봉투를 읽었다고 하지 않는다 */}
            {entry && (
              <>
                <span className={styles.lead}>{entry.note ? t("leadLine") : t("leadStamp")}</span>{" "}
              </>
            )}
            {t(`items.${noteId}`)}
          </p>
          <div className={styles.signRow}>
            {postmark && (
              <PotePostmark
                day={postmarkDay}
                label={tFriend("pote", { name: tChar("pote"), date })}
              />
            )}
            <p className={styles.sign}>{t("sign", { name })}</p>
          </div>
          {askName && <NamePrompt />}
          {entry && (
            <div className={styles.actions}>
              <button type="button" className={styles.action} disabled={keeping} onClick={toggleKept}>
                {entry.noteKept ? t("kept") : t("keep")}
              </button>
              <button type="button" className={styles.action} aria-expanded={sharing} aria-controls={shareId} onClick={() => setSharing((on) => !on)}>
                {tShare("open")}
              </button>
            </div>
          )}
          {keepFailed && (
            <p className={styles.error} role="alert">
              {tToday("saveFailed")}
            </p>
          )}
          {entry && sharing && (
            <div id={shareId} className={styles.sharePanel}>
              <SharePanel noteId={noteId} date={date} line={entry.note} mood={entry.mood} />
            </div>
          )}
        </div>
      ) : (
        <button type="button" className={styles.folded} onClick={open}>
          <span className={styles.foldedText}>{t("folded", { name })}</span>
          <span className={styles.hint}>{t("open")}</span>
        </button>
      )}
    </div>
  );
}
