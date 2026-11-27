"use client";

import { keptNotes, SHARE_SIZES, type Entry, type MonthlyReport, type ShareRatio } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { faceImage, fontVarOf } from "./cardCanvas";
import { drawMonthCard, MONTH_CARD_NOTES, type MonthCardContent } from "./drawMonthCard";
import { primaryFontFamily } from "./drawNoteCard";
import styles from "./MonthShareSheet.module.css";

export interface MonthShareSheetProps {
  report: MonthlyReport;
  entries: readonly Entry[];
  /** 그 언어로 적은 달 이름(11월)과 카드 제목(11월의 후미), 요약(편지 18통을 맡겼어요.) */
  month: string;
  title: string;
  summary: string;
  /** 쪽지를 껐으면 쪽지 칸 없이 달력만 넣는다 */
  notesOn: boolean;
  onClose: () => void;
}

const RATIOS = ["story", "feed"] as const satisfies readonly ShareRatio[];

/**
 * 월간 카드 공유 시트. 화면 아래에서 올라와 스토리 9:16과 피드 4:5 탭, 카드 미리보기, 한 줄 기록 스위치(기본 꺼짐),
 * 이미지 저장과 공유하기를 둔다. 카드는 이 기기에서 그리고 링크는 없다(그달 기록은 주소에 담지 않는다).
 */
export default function MonthShareSheet({ report, entries, month, title, summary, notesOn, onClose }: MonthShareSheetProps) {
  const t = useTranslations();
  const locale = useLocale();
  const character = useCharacter();
  const dialog = useRef<HTMLDialogElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const [withLine, setWithLine] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob; ratio: ShareRatio; fits: boolean; notes: number } | null>(null);
  const [failed, setFailed] = useState<"" | "draw" | "share">("");
  const previewUrl = useRef("");
  const titleId = useId();
  const panelId = useId();
  const kept = useMemo(() => (notesOn ? keptNotes(report, entries, MONTH_CARD_NOTES[ratio]) : []), [notesOn, report, entries, ratio]);
  const eyebrow = useMemo(() => new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(`${report.start}T12:00:00`)).toUpperCase(), [report.start]);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);
  // 보이던 미리보기는 새 카드가 나올 때까지 두고, 떠날 때 지운다
  useEffect(() => () => URL.revokeObjectURL(previewUrl.current), []);

  useEffect(() => {
    let cancelled = false;
    const notes = kept.map((n) => ({
      label: t("report.noteEyebrow", { date: `${n.date.slice(5, 7)}.${n.date.slice(8)}` }),
      text: t(`note.items.${n.noteId}`),
      line: withLine ? n.line : undefined,
    }));
    void renderMonthCard(fontVarOf(locale), face.current, { ratio, eyebrow, title, summary, leadingBlanks: report.leadingBlanks, days: report.days, notes, wordmark: t("meta.wordmark") })
      .then((made) => {
        if (cancelled) return;
        if (!made) {
          // 이전 비율 카드를 저장하지 않게 지운다
          setCard(null);
          setFailed("draw");
          return;
        }
        const url = URL.createObjectURL(made.blob);
        URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = url;
        setFailed("");
        setCard({ url, blob: made.blob, ratio, fits: made.fits, notes: made.notes });
      })
      .catch(() => {
        if (cancelled) return;
        setCard(null);
        setFailed("draw");
      });
    return () => {
      cancelled = true;
    };
  }, [ratio, withLine, kept, locale, eyebrow, title, summary, report, character, t]);

  const fileName = `fumineko-${report.start.slice(0, 7)}.png`;
  const file = card ? new File([card.blob], fileName, { type: "image/png" }) : null;
  const canShareFile = file !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // 공유 시트를 닫은 것은 실패가 아니다
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed("share");
    }
  };
  // 탭은 화살표 키로 옮기고, 고른 탭만 Tab 키로 닿는다
  const tabs = useRef<HTMLDivElement>(null);
  const moveTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = ratio === "story" ? "feed" : "story";
    setRatio(next);
    tabs.current?.querySelector<HTMLButtonElement>(`[data-ratio="${next}"]`)?.focus();
  };
  // 대화상자 자신이 받은 누름은 막을 누른 것이다(내용은 안쪽 상자가 받는다)
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) dialog.current.close();
  };

  return (
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {t("monthShare.title", { month })}
          </h2>
          <button type="button" className={styles.close} aria-label={t("monthShare.close")} onClick={() => dialog.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
        <div ref={tabs} className={styles.tabs} role="tablist" onKeyDown={moveTab}>
          {RATIOS.map((r) => (
            <button key={r} type="button" role="tab" data-ratio={r} className={styles.tab} aria-selected={ratio === r} aria-controls={panelId} tabIndex={ratio === r ? 0 : -1} onClick={() => setRatio(r)}>
              {t(`share.${r}`)}
            </button>
          ))}
        </div>
        <div id={panelId} role="tabpanel" className={styles.panel} aria-label={t(`share.${ratio}`)}>
          <div ref={face} className={styles.hidden} aria-hidden="true">
            <CharacterFace character={character} size={160} />
          </div>
          {card && (
            // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
            <img className={styles.preview} data-ratio={card.ratio} data-fits={card.fits} src={card.url} alt={t("monthShare.preview", { month })} />
          )}
        </div>
        <div className={styles.options}>
          <button type="button" role="switch" aria-checked={withLine} className={styles.switchRow} onClick={() => setWithLine((on) => !on)}>
            {t("monthShare.withLine")}
            <i aria-hidden="true" />
          </button>
          {/* 다 그린 뒤에는 실제로 들어간 장수를 말한다(넘치면 오래된 쪽지가 빠진다) */}
          <p className={styles.hint}>{t("monthShare.hint", { n: card ? card.notes : kept.length })}</p>
          {failed && (
            <p className={styles.hint} role="alert">
              {t(failed === "draw" ? "monthShare.failed" : "monthShare.shareFailed")}
            </p>
          )}
        </div>
        <div className={canShareFile ? styles.actions : styles.actionsSingle}>
          {card && (
            <a className={styles.secondary} href={card.url} download={fileName}>
              {t("share.save")}
            </a>
          )}
          {canShareFile && (
            <button type="button" className={styles.primary} onClick={share}>
              {t("share.share")}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** 월간 카드 한 장을 그려 PNG로 만든다. 언어 글꼴과 라틴 글꼴이 다 내려온 뒤에 그려야 글자 폭과 모양이 맞는다 */
async function renderMonthCard(fontVar: string, faceBox: HTMLDivElement | null, content: Omit<MonthCardContent, "fontFamily" | "latinFamily" | "face">) {
  const root = getComputedStyle(document.documentElement);
  const fontList = root.getPropertyValue(fontVar).trim() || "sans-serif";
  const latinList = root.getPropertyValue("--font-inter-tight").trim() || fontList;
  const texts = [content.title, content.summary, ...content.notes.flatMap((n) => [n.text, n.line ?? ""])].join("");
  const [face] = await Promise.all([
    faceImage(faceBox),
    document.fonts.load(`700 60px ${primaryFontFamily(fontList)}`, texts),
    document.fonts.load(`400 40px ${primaryFontFamily(fontList)}`, texts),
    document.fonts.load(`700 40px ${primaryFontFamily(latinList)}`, `${content.eyebrow}${content.wordmark}`),
  ]);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, SHARE_SIZES[content.ratio]);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { fits, notes } = drawMonthCard(ctx, { ...content, fontFamily: fontList, latinFamily: latinList, face });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob ? { blob, fits, notes } : null;
}
