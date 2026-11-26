"use client";

import { noteSharePath, type Mood, type NoteId, type ShareRatio } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { linkColor } from "@/shared/colors";
import { cardSize, drawNoteCard, primaryFontFamily, type NoteCardContent } from "./drawNoteCard";
import styles from "./SharePanel.module.css";

/** 언어마다 카드를 그리는 글꼴. 값은 fonts.ts가 정한 CSS 변수에서 읽는다 */
const FONT_VAR = { ko: "--font-noto-sans-kr", ja: "--font-noto-sans-jp", en: "--font-inter-tight" } as const;
const fontVarOf = (locale: string): string => (locale in FONT_VAR ? FONT_VAR[locale as keyof typeof FONT_VAR] : FONT_VAR.ko);

export interface SharePanelProps {
  noteId: NoteId;
  /** 카드 위에 쓰는 날짜(이미 그 언어로 적은 글) */
  date: string;
  /** 그날 기록. 사용자가 켤 때만 카드에 들어간다 */
  line?: string | undefined;
  mood: Mood;
}

/** 지금 보이는 카드와 그 카드를 그린 조건. 미리보기 속성은 고른 값이 아니라 이것으로 쓴다 */
interface ShownCard {
  url: string;
  blob: Blob;
  /** 이 카드를 그린 비율. 고른 비율은 새 카드가 나오기 전에 먼저 바뀐다 */
  ratio: ShareRatio;
  fits: boolean;
  font: string;
  fontReady: boolean;
}

/**
 * 받은 쪽지를 카드로 만들어 공유하는 칸. 카드는 이 기기에서 그리고, 한 줄과 기분은 켤 때만 넣는다.
 * 공유 링크에는 언어와 쪽지 id만 담는다(ADR 0009). 파일 공유가 되면 공유 시트로, 안 되면 이미지 저장과 링크 복사로 보낸다.
 */
export default function SharePanel({ noteId, date, line, mood }: SharePanelProps) {
  const t = useTranslations();
  const locale = useLocale();
  const name = useCharacterName();
  const character = useCharacter();
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const [withLine, setWithLine] = useState(false);
  const [withMood, setWithMood] = useState(false);
  const [card, setCard] = useState<ShownCard | null>(null);
  const shown = useRef<string>("");
  const [status, setStatus] = useState<"" | "copied" | "failed">("");
  const face = useRef<HTMLDivElement>(null);
  const groupId = useId();
  const link = `${window.location.origin}${noteSharePath(locale, noteId)}`;
  const note = t(`note.items.${noteId}`);
  const from = t("share.from", { name });

  // 보이던 미리보기는 새 카드가 나올 때까지 두고(저장 링크가 끊기지 않게), 떠날 때 지운다
  useEffect(() => () => URL.revokeObjectURL(shown.current), []);

  useEffect(() => {
    let cancelled = false;
    const fontVar = fontVarOf(locale);
    void renderCard(fontVar, face.current, {
      ratio,
      date,
      note,
      from,
      appName: t("meta.name"),
      line: withLine ? line : undefined,
      mood: withMood ? { label: t(`mood.${mood}`), color: resolveColor(linkColor(mood)) } : undefined,
    })
      .then((made) => {
        if (cancelled) return;
        if (!made) return setStatus("failed");
        const url = URL.createObjectURL(made.blob);
        URL.revokeObjectURL(shown.current);
        shown.current = url;
        setCard({ url, blob: made.blob, ratio, fits: made.fits, font: fontVar, fontReady: made.fontReady });
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [ratio, withLine, withMood, locale, note, date, from, line, mood, t]);

  const file = card ? new File([card.blob], `note-${noteId}.png`, { type: "image/png" }) : null;
  const canShareFile = file !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], url: link });
    } catch (error) {
      // 공유 시트를 닫은 것은 실패가 아니다
      if (!(error instanceof DOMException && error.name === "AbortError")) setStatus("failed");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <section className={styles.panel} aria-label={t("share.label")}>
      <div role="radiogroup" aria-labelledby={groupId} className={styles.row}>
        <span id={groupId} className={styles.caption}>
          {t("share.ratio")}
        </span>
        {(["story", "feed"] as const).map((r) => (
          <label key={r} className={styles.choice}>
            <input type="radio" name={`${groupId}-ratio`} checked={ratio === r} onChange={() => setRatio(r)} />
            {t(`share.${r}`)}
          </label>
        ))}
      </div>
      <div className={styles.row}>
        {line && (
          <label className={styles.choice}>
            <input type="checkbox" checked={withLine} onChange={(e) => setWithLine(e.target.checked)} />
            {t("share.withNote")}
          </label>
        )}
        <label className={styles.choice}>
          <input type="checkbox" checked={withMood} onChange={(e) => setWithMood(e.target.checked)} />
          {t("share.withMood")}
        </label>
      </div>
      <p className={styles.caption}>{t("share.private")}</p>
      <div ref={face} className={styles.hidden} aria-hidden="true">
        <CharacterFace character={character} size={160} />
      </div>
      {card && (
        // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
        <img
          className={styles.preview}
          src={card.url}
          alt={t("share.preview", { name })}
          data-ratio={card.ratio}
          data-fits={card.fits}
          data-font={card.font}
          data-font-ready={card.fontReady}
        />
      )}
      <div className={styles.row}>
        {canShareFile ? (
          <button type="button" className={styles.primary} onClick={share}>
            {t("share.share")}
          </button>
        ) : (
          card && (
            <a className={styles.primary} href={card.url} download={`note-${noteId}.png`}>
              {t("share.save")}
            </a>
          )
        )}
        <button type="button" className={styles.secondary} onClick={copy}>
          {t("share.copy")}
        </button>
      </div>
      <p className={styles.caption} role="status">
        {status === "copied" ? t("share.copied") : status === "failed" ? t("share.failed") : ""}
      </p>
    </section>
  );
}

/**
 * 카드 한 장을 그려 PNG로 만든다. 언어 글꼴이 다 내려온 뒤에 그려야 글자 폭과 모양이 맞는다.
 * 그리기는 대체 글꼴까지 든 목록 전체로, 불러오기와 확인은 언어 글꼴(목록의 첫 글꼴)로만 한다.
 */
async function renderCard(fontVar: string, faceBox: HTMLDivElement | null, content: Omit<NoteCardContent, "fontFamily" | "face">) {
  const fontList = getComputedStyle(document.documentElement).getPropertyValue(fontVar).trim() || "sans-serif";
  const langFont = primaryFontFamily(fontList);
  const noteFont = `700 64px ${langFont}`;
  await Promise.all([document.fonts.load(noteFont, content.note), document.fonts.load(`400 36px ${langFont}`, `${content.date}${content.from}${content.line ?? ""}`)]);
  const face = await faceImage(faceBox);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, cardSize(content.ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { fits } = drawNoteCard(ctx, { ...content, fontFamily: fontList, face });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  // 언어 글꼴이 실제로 그 글자를 그릴 수 있게 내려왔는지(대체 글꼴로 그리지 않았는지) 함께 알린다
  return blob ? { blob, fits, fontReady: document.fonts.check(noteFont, content.note) } : null;
}

/** CSS 변수로 적은 색을 캔버스가 쓰는 실제 색으로 */
function resolveColor(cssColor: string): string {
  const name = cssColor.match(/var\((--[^)]+)\)/)?.[1];
  return name ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#cccccc" : cssColor;
}

/** 화면에 숨겨 그린 캐릭터 얼굴 SVG를 캔버스에 넣을 이미지로 */
async function faceImage(box: HTMLDivElement | null): Promise<HTMLImageElement | undefined> {
  const svg = box?.querySelector("svg");
  if (!svg) return undefined;
  const markup = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}
