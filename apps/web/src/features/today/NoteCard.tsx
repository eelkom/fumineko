"use client";

import { entryCreatedProps } from "@fumineko/analytics";
import { localDateToDate, shouldAskName, type Entry, type LocalDate, type NoteId } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useCompanion } from "@/features/pet/useCharacter";
import { useCharacterName, useCompanionName } from "@/features/pet/useCharacterName";
import { analytics } from "@/platform/analytics";
import { recall, remember } from "@/platform/deviceMemory";
import { reportError } from "@/platform/reportError";
import { linkColor } from "@/shared/colors";
import { endsWithConsonant } from "@/shared/koParticle";
import { useAppStore } from "@/store/AppStoreProvider";
import { PotePostmark } from "./FriendTrace";
import type { LetterView } from "./NoteLetterSheet";
import { entryOn } from "./selectors";
import styles from "./NoteCard.module.css";

// 편지 시트는 답장을 펼 때 불러 첫 진입 번들에 넣지 않는다
const NoteLetterSheet = dynamic(() => import("./NoteLetterSheet"), { ssr: false });

/** 답장을 연 봉투를 적어 두는 기기 기억 키 */
const replyKey = (entryId: string) => `reply-opened:${entryId}`;

/** 이 탭에서 연 봉투. 기기 기억이 막힌 브라우저에서도 탭 안에서는 한 번이 되게 한다 */
const openedHere = new Set<string>();

/**
 * 봉투마다 한 번, 답장 시트를 처음 열 때 남긴다. 예시 봉투는 남기지 않는다.
 * 답장은 봉투를 쓴 날의 오늘 화면에서 열리므로 recorded_days는 그 봉투가 몇 번째 날의 것인지와 같다(1이면 첫 봉투)
 */
function trackReplyOpenedOnce(entries: readonly Entry[], entry: Entry, today: LocalDate) {
  const props = entryCreatedProps(entries, entry, today);
  if (!props || openedHere.has(entry.id) || recall(replyKey(entry.id)) !== null) return;
  openedHere.add(entry.id);
  remember(replyKey(entry.id), "1");
  analytics.track("reply_opened", { recorded_days: props.recorded_days });
}

/** 시트가 무대에 붙지 못할 만큼 화면이 낮으면 이 비율보다 위로 오지 않는다 */
const SHEET_TOP_MAX = 0.55;

/**
 * 오늘의 답장. 카드 자체가 가운데 접힌 종이이고 오른쪽 접힘선 위에 그날 기분 색 봉인이 있다. 하루 기록을 마치면 접힌 답장이 오고,
 * 누르면 그 자리에서 펴지지 않고 무대 아래까지 올라오는 편지 시트(NoteLetterSheet)로 편다. 시트를 여는 동안 카드는 접힌 채이고,
 * 닫으면 카드가 펼쳐져 답장과 다시 펴 보기, 친구에게 건네기만 남는다. 답장은 기록에서 파생하고 저장하지 않는다(오늘 화면이 고른다).
 * 펼친 상태는 오늘 화면이 들고 있어 새로 고치면 다시 접힌다. 이 탭에서 기록해 막 도착했으면 화면 안으로 데려온다.
 */
export function NoteCard(props: {
  noteId: NoteId;
  today: LocalDate;
  opened: boolean;
  onOpen: () => void;
  arrivedSeq: number;
  postmark?: boolean;
  /** 시트가 멈출 무대. 아래 끝에 시트 위 끝을 맞춘다 */
  stage: RefObject<HTMLElement | null>;
}) {
  const { noteId, today, opened, onOpen, arrivedSeq, postmark = false, stage } = props;
  const t = useTranslations("note");
  const tFriend = useTranslations("friendTrace");
  const tChar = useTranslations("character");
  const format = useFormatter();
  const name = useCharacterName();
  const companion = useCompanion();
  const companionName = useCompanionName(companion);
  const askName = useAppStore((s) => shouldAskName(s.profiles));
  const box = useRef<HTMLDivElement>(null);
  const reopenRef = useRef<HTMLButtonElement>(null);
  // 열린 시트와 처음 보일 화면, 시트 위 끝(px). 닫혀 있으면 null
  const [sheet, setSheet] = useState<{ view: LetterView; top: number } | null>(null);
  // 간직하기는 쓰는 동안 다시 누르지 못하게 막고, 쓰지 못하면 알린다
  const [keeping, setKeeping] = useState(false);
  const [keepFailed, setKeepFailed] = useState(false);
  const entries = useAppStore((s) => s.entries);
  const keepNote = useAppStore((s) => s.keepNote);
  const entry = useMemo(() => entryOn(entries, today), [entries, today]);
  // 소인 안의 날짜(월.일)
  const day = `${today.slice(5, 7)}.${today.slice(8)}`;
  const date = format.dateTime(localDateToDate(today), { month: "long", day: "numeric" });

  useEffect(() => {
    if (arrivedSeq) box.current?.scrollIntoView?.({ block: "nearest" });
  }, [arrivedSeq]);

  const openSheet = (view: LetterView) => {
    setKeepFailed(false);
    if (entry) trackReplyOpenedOnce(entries, entry, today);
    // 편지는 무대 아래 끝에서 멈춘다. 무대가 화면 위로 지나갔으면 먼저 데려와 시트 위로 후미가 보이게 한다.
    // 엽서 화면은 위 64px만 남기고 덮으므로 무대를 데려오지 않는다
    const el = view === "letter" ? stage.current : null;
    el?.scrollIntoView?.({ block: "nearest" });
    const bottom = el?.getBoundingClientRect().bottom ?? 0;
    setSheet({ view, top: Math.max(0, Math.min(bottom, window.innerHeight * SHEET_TOP_MAX)) });
  };
  const closeSheetAndUnfold = () => {
    setSheet(null);
    // 카드는 시트를 닫을 때 펼친다(펴지는 모션은 시트 하나). 초점은 펼친 카드의 다시 펴 보기로 돌아온다
    onOpen();
    requestAnimationFrame(() => reopenRef.current?.focus());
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
  // 이 탭에서 막 기록해 접힌 채 도착한 답장만 내려앉는 모션을 탄다
  const arrivedFolded = arrivedSeq > 0 && !opened;
  return (
    <>
      {sheet && entry && (
        <NoteLetterSheet
          noteId={noteId}
          mood={entry.mood}
          line={entry.note}
          localDate={today}
          day={day}
          name={name}
          askName={askName}
          kept={!!entry.noteKept}
          keeping={keeping}
          keepFailed={keepFailed}
          onKeep={() => void toggleKept()}
          initialView={sheet.view}
          top={sheet.top}
          onClose={closeSheetAndUnfold}
        />
      )}
      <div ref={box} className={opened ? styles.wrap : styles.wrapFolded} data-arrived={arrivedFolded ? arrivedSeq : undefined} role="region" aria-label={t("label")}>
        {!opened && entry && <i className={styles.seal} style={{ background: linkColor(entry.mood) }} aria-hidden="true" />}
        <span className={styles.eyebrow} aria-hidden="true">
          {t("eyebrow")}
        </span>
        {opened ? (
          <div className={styles.opened}>
            <p className={styles.text}>{t(`items.${noteId}`)}</p>
            <div className={styles.signRow}>
              {postmark && <PotePostmark day={day} label={tFriend("pote", { name: tChar("pote"), date })} />}
              <p className={styles.sign}>{t("sign", { name })}</p>
            </div>
            {entry && (
              <div className={styles.actions}>
                <button ref={reopenRef} type="button" className={styles.action} onClick={() => openSheet("letter")}>
                  {t("reopen")}
                </button>
                <button type="button" className={styles.action} onClick={() => openSheet("postcard")}>
                  {t("give")}
                </button>
              </div>
            )}
          </div>
        ) : (
          <button type="button" className={styles.folded} onClick={() => openSheet("letter")}>
            <span className={styles.foldedText}>
              {/* 짝꿍이 있으면 짝꿍이 후미의 답장을 물어 온다. 한국어 조사는 짝꿍 이름 끝 받침으로 고른다 */}
              {companionName
                ? t("foldedCompanion", { companion: companionName, name, final: endsWithConsonant(companionName) ? "consonant" : "other" })
                : t("folded", { name })}
            </span>
            <span className={styles.hint}>{t("open")}</span>
          </button>
        )}
      </div>
    </>
  );
}
