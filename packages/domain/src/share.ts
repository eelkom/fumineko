import { FIRST_NOTE, NEW_MONTH_NOTE, NOTE_POOLS, type NoteId } from "./constants";

/**
 * 쪽지 공유 카드. 사용자 카드는 기기에서 그리고, 공유 링크는 쪽지 id만 담는 정적 페이지다.
 * 크기와 글자 맞추기 규칙은 기기 캔버스와 링크 미리보기 이미지가 함께 쓴다.
 */
export const SHARE_SIZES = {
  /** 스토리용 세로 9:16 */
  story: { width: 1080, height: 1920 },
  /** 피드용 세로 3:4 */
  feed: { width: 1080, height: 1440 },
} as const;
export type ShareRatio = keyof typeof SHARE_SIZES;

/** 링크 미리보기(OG) 이미지 크기 */
export const SHARE_PREVIEW_SIZE = { width: 1200, height: 630 } as const;

/** 쪽지 글이 놓이는 폭(카드 폭에 대한 비율)과 줄 수 상한, 글자 크기 단계(큰 것부터) */
export const NOTE_CARD_TEXT = { widthRatio: 0.78, maxLines: 5, fontSizes: [84, 76, 68, 60, 52] } as const;

/** 쪽지 풀의 모든 쪽지. 공유 링크 페이지와 미리보기 이미지를 이만큼 빌드 때 만든다 */
export const ALL_NOTE_IDS: readonly NoteId[] = [FIRST_NOTE, NEW_MONTH_NOTE, ...NOTE_POOLS.comfort, ...NOTE_POOLS.joy];
export const isNoteId = (value: string): value is NoteId => (ALL_NOTE_IDS as readonly string[]).includes(value);

/**
 * 쪽지 공유 링크의 경로. 언어와 쪽지 id만 담는다. 날짜, 기록, 기분, 캐릭터 이름은 담지 않는다.
 */
export const noteSharePath = (locale: string, noteId: NoteId): string => `/${locale}/n/${noteId}`;

/** 글자 폭을 재는 함수. 그리는 쪽(캔버스, 테스트)이 글자 크기에 맞춰 넣어 준다 */
export type Measure = (text: string, fontSize: number) => number;

/**
 * 한 줄 폭 안에 들도록 줄을 나눈다. 띄어 쓴 말(한국어, 영어)은 말 단위로, 띄어 쓰지 않는 일본어는 글자 단위로 나눈다.
 * 한 말이 폭보다 길면 그 말을 글자 단위로 나눈다.
 */
export function wrapText(text: string, fontSize: number, maxWidth: number, measure: Measure): string[] {
  const units = text.includes(" ") ? text.split(" ").map((w, i, all) => (i < all.length - 1 ? `${w} ` : w)) : Array.from(text);
  const lines: string[] = [];
  let line = "";
  const push = (piece: string) => {
    if (line && measure((line + piece).trimEnd(), fontSize) > maxWidth) {
      lines.push(line.trimEnd());
      line = "";
    }
    line += piece;
  };
  for (const unit of units) {
    if (measure(unit.trimEnd(), fontSize) > maxWidth) Array.from(unit).forEach(push);
    else push(unit);
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/**
 * 쪽지 글을 카드에 맞춘다. 큰 글자부터 줄여 가며 줄 수 상한 안에 드는 첫 크기를 고른다.
 * 가장 작은 크기로도 넘치면 fits가 false다(쪽지 문구 테스트가 이런 쪽지를 막는다).
 */
export function fitNoteText(text: string, cardWidth: number, measure: Measure): { fontSize: number; lines: string[]; fits: boolean } {
  const maxWidth = cardWidth * NOTE_CARD_TEXT.widthRatio;
  for (const fontSize of NOTE_CARD_TEXT.fontSizes) {
    const lines = wrapText(text, fontSize, maxWidth, measure);
    if (lines.length <= NOTE_CARD_TEXT.maxLines) return { fontSize, lines, fits: true };
  }
  const fontSize = NOTE_CARD_TEXT.fontSizes.at(-1)!;
  return { fontSize, lines: wrapText(text, fontSize, maxWidth, measure), fits: false };
}

/** 마당 찍기 카드에 단골이 적는 메시지 한 줄의 글자 수 상한. 라틴 글자는 폭이 좁아 영어는 두 배다 */
export const yardCardMessageMax = (locale: string): number => (locale === "en" ? 60 : 30);

/** 상한을 넘친 메시지를 글자(이모지 한 개는 한 글자) 단위로 자른다 */
export const clipYardCardMessage = (text: string, locale: string): string => Array.from(text).slice(0, yardCardMessageMax(locale)).join("");
