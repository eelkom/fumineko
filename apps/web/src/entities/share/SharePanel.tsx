"use client";

import { noteSharePath, type LocalDate, type Mood, type NoteId, type ShareRatio } from "@fumineko/domain";
import { ColorRest } from "@fumineko/tokens";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { analytics } from "@/platform/analytics";
import { Alley, useSky } from "@/entities/pet/Alley";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { latestMoodColor, petLinks } from "@/entities/pet/links";
import { Pet } from "@/entities/pet/Pet";
import { LEAD } from "@/entities/pet/useCharacter";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { linkColor } from "@/shared/lib/colors";
import { useAppStore } from "@/store/AppStoreProvider";
import { cardSize, drawNoteCard, pictureRect, POSTCARD, postmarkDate, primaryFontFamily, type NoteCardContent } from "./drawNoteCard";
import { faceImage, fontVarOf, handVarOf, paperRecolor, svgImage } from "./cardCanvas";
import { ShareFrame, ShareSaveButton, shareStyles } from "./ShareFrame";
import styles from "./SharePanel.module.css";

export interface SharePanelProps {
  noteId: NoteId;
  /** 답장을 받은 날. 소인에 YYYY.MM.DD로 찍힌다 */
  localDate: LocalDate;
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
 * 받은 쪽지를 카드로 만들어 공유하는 칸. 이달 카드와 같은 공유 창 틀(ShareFrame)에 미리보기, 비율, 넣을 것 스위치를 두고,
 * 아래에 붙은 버튼 줄은 주 버튼 이미지 저장과 링크 복사다. 카드는 이 기기에서 그리고, 한 줄과 기분은 켤 때만 넣는다.
 * 공유 링크에는 언어와 쪽지 id만 담는다(ADR 0009).
 */
export default function SharePanel({ noteId, localDate, line, mood }: SharePanelProps) {
  const t = useTranslations();
  const locale = useLocale();
  const name = useCharacterName();
  const character = LEAD;
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const [withLine, setWithLine] = useState(false);
  const [withMood, setWithMood] = useState(false);
  const [card, setCard] = useState<ShownCard | null>(null);
  const shown = useRef<string>("");
  const [status, setStatus] = useState<"" | "copied" | "failed" | "drawFailed">("");
  const face = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sky = useSky();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  const sealColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  const pic = pictureRect(ratio);
  // 엽서 그림 면과 같은 비율의 골목. 폭은 오늘 무대 그림 폭이다
  const alleyHeight = Math.round((POSTCARD.stageWidth * pic.height) / pic.width);
  const link = `${window.location.origin}${noteSharePath(locale, noteId)}`;
  const note = t(`note.items.${noteId}`);
  const from = t("share.from", { name });

  // 엽서 화면을 연 것(이 칸은 엽서 화면에서만 그려진다)
  useEffect(() => {
    analytics.track("share_opened", {});
  }, []);

  // 보이던 미리보기는 새 카드가 나올 때까지 두고(저장 링크가 끊기지 않게), 떠날 때 지운다
  useEffect(() => () => URL.revokeObjectURL(shown.current), []);

  useEffect(() => {
    let cancelled = false;
    const fontVar = fontVarOf(locale);
    const handVar = handVarOf(locale);
    void renderCard(fontVar, handVar, { face: face.current, stage: stage.current, withMood }, {
      ratio,
      note,
      from,
      appName: t("meta.name"),
      line: withLine ? line : undefined,
      moodColor: withMood ? resolveColor(linkColor(mood)) : undefined,
      postmark: { office: t("note.postOffice"), date: postmarkDate(localDate) },
    })
      .then((made) => {
        if (cancelled) return;
        if (!made) return setStatus("drawFailed");
        const url = URL.createObjectURL(made.blob);
        URL.revokeObjectURL(shown.current);
        shown.current = url;
        setCard({ url, blob: made.blob, ratio, fits: made.fits, font: handVar, fontReady: made.fontReady });
      })
      .catch(() => {
        if (!cancelled) setStatus("drawFailed");
      });
    return () => {
      cancelled = true;
    };
    // 골목 높이와 하늘, 허리가 바뀌면 숨긴 그림이 다시 그려진 뒤 카드도 다시 그린다
  }, [ratio, withLine, withMood, locale, note, localDate, from, line, mood, t, alleyHeight, sky, links, sealColor]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
      analytics.track("share_completed", { how: "copy" });
    } catch {
      setStatus("failed");
    }
  };

  const preview = card && (
    // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
    <img
      className={shareStyles.preview}
      src={card.url}
      alt={t("share.preview", { name })}
      data-ratio={card.ratio}
      data-fits={card.fits}
      data-font={card.font}
      data-font-ready={card.fontReady}
    />
  );
  const switches = [
    ...(line ? [{ label: t("share.withNote"), on: withLine, onToggle: () => setWithLine((on) => !on) }] : []),
    { label: t("share.withMood"), on: withMood, onToggle: () => setWithMood((on) => !on) },
  ];
  const save = <ShareSaveButton card={card} fileName={`note-${noteId}.png`} onSaved={(how) => analytics.track("share_completed", { how })} />;
  const notes = (
    <>
      <p className={shareStyles.note}>{t("share.private")}</p>
      <p className={shareStyles.note} role="status">
        {status === "" ? "" : t(`share.${status}`)}
      </p>
    </>
  );

  return (
    <section className={styles.panel} aria-label={t("share.label")}>
      <ShareFrame
        preview={preview}
        ratio={ratio}
        onRatio={setRatio}
        switches={switches}
        notes={notes}
        actions={
          <>
            {save}
            <button type="button" className={shareStyles.secondary} onClick={copy}>
              {t("share.copy")}
            </button>
          </>
        }
      >
        <div ref={face} className={shareStyles.hidden} aria-hidden="true">
          <CharacterFace character={character} size={160} />
        </div>
        {/* 엽서 그림 면에 옮길 골목과 지금 길이의 캐릭터. 화면의 무대를 읽지 않고 여기서 따로 그린다 */}
        <div ref={stage} className={shareStyles.hidden} aria-hidden="true">
          <div data-part="alley">
            <Alley sky={sky} height={alleyHeight} />
          </div>
          <div data-part="pet">
            <Pet links={links} character={character} moodColor={sealColor} />
          </div>
        </div>
      </ShareFrame>
    </section>
  );
}

/**
 * 엽서 한 장을 그려 PNG로 만든다. 언어 글꼴과 손글씨가 다 내려온 뒤에 그려야 글자 폭과 모양이 맞는다.
 * 그리기는 대체 글꼴까지 든 목록 전체로, 불러오기와 확인은 목록의 첫 글꼴로만 한다. 손글씨를 받지 못하면 언어 글꼴로 그린다.
 * 기분을 끄면 마디와 봉인의 기분 색을 종이색으로 바꿔 옮긴다
 */
async function renderCard(
  fontVar: string,
  handVar: string,
  boxes: { face: HTMLDivElement | null; stage: HTMLDivElement | null; withMood: boolean },
  content: Omit<NoteCardContent, "fontFamily" | "handFamily" | "face" | "alley" | "pet" | "companion">,
) {
  const root = getComputedStyle(document.documentElement);
  const fontList = root.getPropertyValue(fontVar).trim() || "sans-serif";
  const handList = root.getPropertyValue(handVar).trim();
  const langFont = primaryFontFamily(fontList);
  const handFont = handList ? primaryFontFamily(handList) : langFont;
  const noteFont = `700 64px ${handFont}`;
  await Promise.all([
    document.fonts.load(noteFont, `${content.note}${content.from}`),
    document.fonts.load(`400 36px ${langFont}`, `${content.postmark.office}${content.appName}${content.line ?? ""}`),
  ]);
  const recolor = paperRecolor(boxes.withMood, ColorRest);
  const alleySvg = boxes.stage?.querySelector<SVGSVGElement>("[data-part=alley] svg");
  const petSvg = boxes.stage?.querySelector<SVGSVGElement>("[data-part=pet] svg");
  const companionSvg = boxes.stage?.querySelector<SVGSVGElement>("[data-part=companion] svg");
  const [face, alley, petImage, companionImage] = await Promise.all([
    faceImage(boxes.face),
    svgImage(sized(alleySvg, POSTCARD.stageWidth)),
    svgImage(petSvg, recolor),
    svgImage(companionSvg, recolor),
  ]);
  const asCard = (image: HTMLImageElement | undefined, svg: SVGSVGElement | null | undefined) =>
    image && svg ? { image, width: Number(svg.getAttribute("width")), height: Number(svg.getAttribute("height")) } : undefined;
  const pet = asCard(petImage, petSvg);
  const companion = asCard(companionImage, companionSvg);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, cardSize(content.ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { fits } = drawNoteCard(ctx, { ...content, fontFamily: fontList, handFamily: handList ? `${handList}, ${fontList}` : fontList, face, alley, pet, companion });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  // 손글씨가 실제로 그 글자를 그릴 수 있게 내려왔는지(대체 글꼴로 그리지 않았는지) 함께 알린다
  return blob ? { blob, fits, fontReady: document.fonts.check(noteFont, content.note) } : null;
}

/** 폭을 100%로 둔 SVG(골목)는 이미지로 옮길 때 크기를 잃어, 그린 폭을 박은 사본을 쓴다 */
function sized(svg: SVGSVGElement | null | undefined, width: number): SVGSVGElement | undefined {
  if (!svg) return undefined;
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(width));
  return copy;
}

/** CSS 변수로 적은 색을 캔버스가 쓰는 실제 색으로 */
function resolveColor(cssColor: string): string {
  const name = cssColor.match(/var\((--[^)]+)\)/)?.[1];
  return name ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#cccccc" : cssColor;
}
