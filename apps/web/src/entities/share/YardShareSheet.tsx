"use client";

import { clipYardCardMessage, localDateToDate, SHARE_SIZES, type CharacterId, type LocalDate, type Mood, type ShareRatio } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { Sheet } from "@/shared/ui/Sheet";
import { faceImage, fontVarOf, handVarOf } from "./cardCanvas";
import { MOOD_COLORS } from "./drawMonthCard";
import { drawYardCard, YARD_CARD, YARD_CARD_SCALE, type YardCardContent } from "./drawYardCard";
import { postmarkDate, primaryFontFamily } from "./drawNoteCard";
import { ShareFrame, ShareSaveButton, shareStyles } from "./ShareFrame";
import { stageImage } from "./stageImage";
import styles from "./YardShareSheet.module.css";

/** 숨겨 그리는 무대 폭. 후미 탭 무대(375 화면, 좌우 16 여백)와 같은 폭이라 자리가 화면과 같다. 카드는 이 그림을 YARD_CARD.art 폭으로 줄여 담는다 */
const STAGE_WIDTH = 343;
/** 메시지를 고치는 동안 카드를 다시 그리기 전에 기다리는 시간 */
const TYPING_MS = 150;
/** 친구 그림을 받아 오기를 기다리는 가장 긴 시간. 그 뒤에는 받은 것만 그린다 */
const ART_WAIT_MS = 3000;

export interface YardShareSheetProps {
  /** 버튼과 말풍선 없이 숨겨 그릴 지금 무대(멈춘 판) */
  art: ReactNode;
  /** 우표 얼굴: 지금 마당의 첫 친구, 없으면 후미 */
  stampFace: CharacterId;
  /** 오늘 기분. 우표 바탕이 그 기분 색이고, 기분이 없으면 흰색 */
  mood: Mood | null;
  /** 오늘 남긴 한 줄. 없으면 불러오기 버튼이 없다 */
  todayLine: string | null;
  today: LocalDate;
  onClose: () => void;
}

/**
 * 마당 찍기 창(단골). 답장 엽서, 이달 카드와 같은 공유 창 틀에 메시지 칸과 "오늘 한 줄 불러오기"를 더한다.
 * 메시지는 이 창 안에서만 쓰고 저장하거나 보내지 않아, 창을 닫았다 열면 다시 오늘 날짜 줄이다.
 * 마당 그림은 창을 열 때 한 번 옮기고, 비율과 메시지가 바뀌면 카드만 다시 그린다
 */
export default function YardShareSheet({ art, stampFace, mood, todayLine, today, onClose }: YardShareSheetProps) {
  const t = useTranslations();
  const locale = useLocale();
  const format = useFormatter();
  const dateLine = format.dateTime(localDateToDate(today), { month: "long", day: "numeric", weekday: "long" });
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const [message, setMessage] = useState(dateLine);
  const typed = useTyped(message);
  const { parts, stageBox, faceBox } = useCardParts();
  const fieldId = useId();
  const { card, failed } = useYardCard(parts, {
    ratio,
    stampColor: mood ? MOOD_COLORS[mood] : undefined,
    postmark: { office: t("note.postOffice"), date: postmarkDate(today) },
    message: clipYardCardMessage(typed, locale),
    title: t("yard.title"),
    appName: t("meta.name"),
    locale,
  });
  const broken = failed || parts.state === "failed";
  // 한국어와 일본어 입력기가 글자를 짓는 동안은 자르지 않는다(자르면 짓던 글자가 깨진다). 다 지으면 자른다
  const typeMessage = (value: string, composing: boolean) => setMessage(composing ? value : clipYardCardMessage(value, locale));

  const preview = card && (
    // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
    <img className={shareStyles.preview} data-ratio={card.ratio} src={card.url} alt={t("yard.snapshot.preview")} />
  );
  const notes = (
    <>
      <div className={styles.field}>
        <label htmlFor={fieldId} className={styles.label}>
          {t("yard.snapshot.message")}
        </label>
        <input
          id={fieldId}
          className={styles.input}
          value={message}
          onChange={(e) => typeMessage(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)}
          onCompositionEnd={(e) => typeMessage(e.currentTarget.value, false)}
          autoComplete="off"
        />
        {todayLine && (
          <button type="button" className={styles.load} onClick={() => setMessage(clipYardCardMessage(todayLine, locale))}>
            {t("yard.snapshot.loadLine")}
          </button>
        )}
      </div>
      {broken && (
        <p className={shareStyles.note} role="alert">
          {t("share.drawFailed")}
        </p>
      )}
    </>
  );

  return (
    <Sheet title={t("yard.snapshot.title")} closeLabel={t("yard.snapshot.close")} onClose={onClose} className={shareStyles.sheet}>
      <ShareFrame preview={preview} ratio={ratio} onRatio={setRatio} switches={[]} notes={notes} actions={<ShareSaveButton card={broken ? null : card} fileName={`fumineko-yard-${today}.png`} />}>
        <div ref={faceBox} className={shareStyles.hidden} aria-hidden="true">
          <CharacterFace character={stampFace} size={120} />
        </div>
        <div ref={stageBox} className={shareStyles.hidden} aria-hidden="true">
          <div style={{ width: STAGE_WIDTH }}>{art}</div>
        </div>
      </ShareFrame>
    </Sheet>
  );
}

/** 메시지를 고치는 동안은 잠깐 기다렸다가 마지막 값으로 카드를 다시 그린다 */
function useTyped(message: string): string {
  const [typed, setTyped] = useState(message);
  useEffect(() => {
    const timer = setTimeout(() => setTyped(message), TYPING_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return typed;
}

type CardInput = Omit<YardCardContent, "stage" | "face" | "fontFamily" | "handFamily"> & { locale: string };
type Card = { url: string; blob: Blob; ratio: ShareRatio };

/**
 * 옮긴 무대와 얼굴, 지금 고른 비율과 메시지로 카드 PNG를 그린다. 새 카드가 나올 때까지 앞 카드를 그대로 두어,
 * 다시 그리는 사이에 "이미지 저장"을 눌러도 받을 수 있다. 앞 카드의 주소는 새 카드가 나온 뒤에 놓는다
 */
function useYardCard(parts: CardParts, input: CardInput): { card: Card | null; failed: boolean } {
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  const { ratio, stampColor, postmark, message, title, appName, locale } = input;
  const { office, date } = postmark;
  useEffect(() => {
    if (parts.state !== "ready") return;
    let live = true;
    const content: YardCardContent = {
      ratio,
      stage: parts.stage,
      face: parts.face,
      stampColor,
      postmark: { office, date },
      message,
      title,
      appName,
      fontFamily: cssFont(fontVarOf(locale)),
      handFamily: cssFont(handVarOf(locale)),
    };
    void renderYardCard(content)
      .then((blob) => {
        if (!live) return;
        setFailed(!blob);
        setCard(blob ? { url: URL.createObjectURL(blob), blob, ratio } : null);
      })
      .catch(() => {
        if (!live) return;
        setFailed(true);
        setCard(null);
      });
    return () => {
      live = false;
    };
  }, [parts, ratio, stampColor, office, date, message, title, appName, locale]);
  // 카드가 바뀌거나 창이 닫히면 앞 카드의 주소를 놓는다
  useEffect(() => {
    if (!card) return;
    return () => URL.revokeObjectURL(card.url);
  }, [card]);
  return { card, failed };
}

type CardParts = { state: "making" } | { state: "failed" } | { state: "ready"; stage: CanvasImageSource | undefined; face: CanvasImageSource | undefined };

/** 창을 열 때 숨겨 그린 무대와 우표 얼굴을 한 번 이미지로 옮긴다. 친구 그림이 따로 오면 받을 때까지 기다린다 */
function useCardParts() {
  const stageBox = useRef<HTMLDivElement>(null);
  const faceBox = useRef<HTMLDivElement>(null);
  const [parts, setParts] = useState<CardParts>({ state: "making" });
  useEffect(() => {
    let live = true;
    void (async () => {
      const root = stageBox.current?.querySelector<HTMLElement>("section") ?? null;
      await waitForStageDrawn(root);
      const [stage, face] = await Promise.all([stageImage(root, YARD_CARD_SCALE), faceImage(faceBox.current)]);
      if (live) setParts({ state: "ready", stage, face });
    })().catch(() => {
      if (live) setParts({ state: "failed" });
    });
    return () => {
      live = false;
    };
  }, []);
  return { parts, stageBox, faceBox };
}

/** 무대에 온 친구마다, 그리고 고른 마당 날씨가 그려질 때까지 기다린다(둘 다 따로 받는다). 오래 걸리면 받은 것만 쓴다 */
async function waitForStageDrawn(root: HTMLElement | null): Promise<void> {
  const started = Date.now();
  const ready = () => [...(root?.querySelectorAll("[data-friend]") ?? [])].every((spot) => spot.querySelector("svg")) && (!root?.dataset.yard || root.querySelector("[data-weather]") !== null);
  while (!ready() && Date.now() - started < ART_WAIT_MS) await new Promise((r) => setTimeout(r, 50));
}

/** 글꼴 변수의 지금 값(CSS font-family 목록) */
const cssFont = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "sans-serif";

/** 카드 한 장을 PNG로. 글꼴이 다 내려온 뒤에 그려야 글자 폭과 모양이 맞는다 */
async function renderYardCard(content: YardCardContent): Promise<Blob | null> {
  const s = YARD_CARD_SCALE;
  const app = primaryFontFamily(content.fontFamily);
  const hand = primaryFontFamily(content.handFamily);
  const { fonts, message } = YARD_CARD;
  await Promise.all([
    document.fonts.load(`700 ${message.fontSize[content.ratio] * s}px ${hand}`, `${content.message}${content.title}`),
    document.fonts.load(`700 ${fonts.date * s}px ${app}`, `${content.postmark.office}${content.postmark.date}${content.appName}`),
    document.fonts.load(`400 ${fonts.appName * s}px ${app}`, content.appName),
  ]).catch(() => undefined);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, SHARE_SIZES[content.ratio]);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawYardCard(ctx, content);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}
