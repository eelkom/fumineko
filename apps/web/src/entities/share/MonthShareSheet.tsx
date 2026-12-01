"use client";

import { keptNotes, SHARE_SIZES, type Entry, type MonthlyReport, type ShareRatio } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { faceImage, fontVarOf } from "./cardCanvas";
import { drawMonthCard, MONTH_CARD_NOTES, type MonthCardContent } from "./drawMonthCard";
import { primaryFontFamily } from "./drawNoteCard";
import { Sheet } from "@/shared/ui/Sheet";
import { ShareFrame, ShareSaveButton, shareStyles } from "./ShareFrame";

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

/**
 * 월간 카드 공유 시트. 답장 엽서와 같은 공유 창 틀(공용 시트와 ShareFrame)에 카드 미리보기, 비율 세그먼트,
 * 한 줄 기록 스위치(기본 꺼짐), 아래 고정 이미지 저장을 둔다. 카드는 이 기기에서 그리고 링크는 없다(그달 기록은 주소에 담지 않는다).
 */
export default function MonthShareSheet({ report, entries, month, title, summary, notesOn, onClose }: MonthShareSheetProps) {
  const t = useTranslations();
  const locale = useLocale();
  const character = LEAD;
  const face = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const [withLine, setWithLine] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob; ratio: ShareRatio; fits: boolean; notes: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const previewUrl = useRef("");
  const kept = useMemo(() => (notesOn ? keptNotes(report, entries, MONTH_CARD_NOTES[ratio]) : []), [notesOn, report, entries, ratio]);
  const eyebrow = useMemo(() => new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(`${report.start}T12:00:00`)).toUpperCase(), [report.start]);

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
          setFailed(true);
          return;
        }
        const url = URL.createObjectURL(made.blob);
        URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = url;
        setFailed(false);
        setCard({ url, blob: made.blob, ratio, fits: made.fits, notes: made.notes });
      })
      .catch(() => {
        if (cancelled) return;
        setCard(null);
        setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ratio, withLine, kept, locale, eyebrow, title, summary, report, character, t]);

  const fileName = `fumineko-${report.start.slice(0, 7)}.png`;
  const preview = card && (
    // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
    <img className={shareStyles.preview} data-ratio={card.ratio} data-fits={card.fits} src={card.url} alt={t("monthShare.preview", { month })} />
  );
  const save = <ShareSaveButton card={card} fileName={fileName} />;
  const notes = (
    <>
      {/* 다 그린 뒤에는 실제로 들어간 장수를 말한다(넘치면 오래된 쪽지가 빠진다) */}
      <p className={shareStyles.note}>{t("monthShare.hint", { n: card ? card.notes : kept.length })}</p>
      {failed && (
        <p className={shareStyles.note} role="alert">
          {t("monthShare.failed")}
        </p>
      )}
    </>
  );

  return (
    <Sheet title={t("monthShare.title", { month })} closeLabel={t("monthShare.close")} onClose={onClose} className={shareStyles.sheet}>
      <ShareFrame
        preview={preview}
        ratio={ratio}
        onRatio={setRatio}
        switches={[{ label: t("monthShare.withLine"), on: withLine, onToggle: () => setWithLine((on) => !on) }]}
        notes={notes}
        actions={save}
      >
        <div ref={face} className={shareStyles.hidden} aria-hidden="true">
          <CharacterFace character={character} size={160} />
        </div>
      </ShareFrame>
    </Sheet>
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
