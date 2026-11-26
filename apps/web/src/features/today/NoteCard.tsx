"use client";

import { localDateToDate, shouldAskName, type LocalDate, type NoteId } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { useAppStore } from "@/store/AppStoreProvider";
import { NamePrompt } from "./NamePrompt";
import { entryOn } from "./selectors";
import styles from "./NoteCard.module.css";

// 카드를 그리는 코드는 공유를 누를 때 불러 첫 진입 번들에 넣지 않는다
const SharePanel = dynamic(() => import("@/features/share/SharePanel"), { ssr: false });

/**
 * 오늘의 쪽지. 하루 기록을 마치면 접힌 쪽지가 오고, 누르면 펴진다. 쪽지는 기록에서 파생하고 저장하지 않는다(오늘 화면이 고른다).
 * 펼친 상태는 오늘 화면이 들고 있어 새로 고치면 다시 접힌다. 이 탭에서 기록해 막 도착했으면 화면 안으로 데려온다.
 */
export function NoteCard(props: { noteId: NoteId; today: LocalDate; opened: boolean; onOpen: () => void; arrivedSeq: number }) {
  const { noteId, today, opened, onOpen, arrivedSeq } = props;
  const t = useTranslations("note");
  const tShare = useTranslations("share");
  const format = useFormatter();
  const name = useCharacterName();
  const askName = useAppStore((s) => shouldAskName(s.profiles));
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const labelId = useId();
  const [sharing, setSharing] = useState(false);
  const entries = useAppStore((s) => s.entries);
  const entry = useMemo(() => entryOn(entries, today), [entries, today]);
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
  return (
    <div ref={box} className={styles.wrap} role="region" aria-labelledby={labelId}>
      <span id={labelId} className={styles.eyebrow}>
        {t("label")}
      </span>
      {opened ? (
        <div className={styles.opened}>
          <p ref={text} tabIndex={-1} className={styles.text}>
            {t(`items.${noteId}`)}
          </p>
          <p className={styles.sign}>{t("sign", { name, date })}</p>
          {askName && <NamePrompt />}
          {entry &&
            (sharing ? (
              <SharePanel noteId={noteId} date={date} line={entry.note} mood={entry.mood} />
            ) : (
              <button type="button" className={styles.share} onClick={() => setSharing(true)}>
                {tShare("open")}
              </button>
            ))}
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
