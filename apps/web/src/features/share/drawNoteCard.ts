import { fitNoteText, NOTE_MAX, SHARE_SIZES, wrapText, type ShareRatio } from "@fumineko/domain";
import { ColorCanvas, ColorInk, ColorInk2, ColorPaper } from "@fumineko/tokens";

export interface NoteCardContent {
  ratio: ShareRatio;
  /** 위에 놓이는 날짜 */
  date: string;
  note: string;
  /** 아래 줄: 캐릭터 이름과 앱 이름 */
  from: string;
  appName: string;
  /** 사용자가 켰을 때만 넣는 한 줄과 기분 */
  line?: string | undefined;
  mood?: { label: string; color: string } | undefined;
  /** 언어별 글꼴 이름(CSS font-family 값) */
  fontFamily: string;
  /** 캐릭터 얼굴 그림. 다 불러온 이미지만 받는다 */
  face?: CanvasImageSource | undefined;
}

const PAPER = ColorPaper;
const CANVAS = ColorCanvas;
const INK = ColorInk;
const INK_2 = ColorInk2;
/** 한 줄 기록(80자 이내)이 다 들어가는 글자 크기, 폭, 줄 수 */
export const LINE_TEXT = { fontSize: 32, widthRatio: 0.84, maxLines: 3 } as const;

/**
 * 글꼴 목록(CSS font-family 값)에서 첫 글꼴만 꺼낸다. 따옴표까지 CSS 값 그대로 돌려주고, 비어 있으면 sans-serif.
 * next/font의 목록 뒤쪽 대체 글꼴은 기기의 Arial(local)을 가리켜, Arial이 없는 기기에서는 불러오지 못한다.
 * 목록 전체로 document.fonts.load를 부르면 그 하나 때문에 거부되므로, 불러오기와 확인은 첫 글꼴로만 한다.
 */
export function primaryFontFamily(families: string): string {
  return families.trim().match(/^("[^"]*"|'[^']*'|[^,]+)/)?.[1]?.trim() || "sans-serif";
}

/**
 * 카드 비율의 캔버스 크기. 그리기 전에 부르는 쪽이 캔버스에 맞춘다
 */
export const cardSize = (ratio: NoteCardContent["ratio"]) => SHARE_SIZES[ratio];

/**
 * 쪽지 카드 한 장을 캔버스에 그린다. 위에 날짜, 가운데 쪽지, 아래에 캐릭터와 앱 이름 한 줄.
 * 쪽지 글은 도메인의 맞추기 규칙으로 크기와 줄을 정해, 가장 긴 쪽지도 카드 안에 든다. fits로 그 결과를 돌려준다.
 */
export function drawNoteCard(ctx: CanvasRenderingContext2D, c: NoteCardContent): { fits: boolean } {
  // 캔버스 크기는 부르는 쪽이 카드 비율에 맞춰 둔다(cardSize)
  const { width: W, height: H } = SHARE_SIZES[c.ratio];
  const font = (size: number, weight = 700) => `${weight} ${size}px ${c.fontFamily}`;
  ctx.fillStyle = CANVAS;
  ctx.fillRect(0, 0, W, H);
  const margin = 72;
  ctx.fillStyle = PAPER;
  ctx.fillRect(margin, margin, W - margin * 2, H - margin * 2);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK_2;
  ctx.font = font(40, 400);
  ctx.fillText(c.date, W / 2, margin + 120);

  const measure = (text: string, size: number) => {
    ctx.font = font(size);
    return ctx.measureText(text).width;
  };
  const fit = fitNoteText(c.note, W, measure);
  const lineHeight = fit.fontSize * 1.45;
  const extra = (c.line ? 1 : 0) + (c.mood ? 1 : 0);
  const blockTop = H / 2 - (fit.lines.length * lineHeight) / 2 - extra * 40;
  ctx.fillStyle = INK;
  ctx.font = font(fit.fontSize);
  fit.lines.forEach((line, i) => ctx.fillText(line, W / 2, blockTop + lineHeight * (i + 0.5)));

  let y = blockTop + fit.lines.length * lineHeight + 64;
  if (c.mood) {
    ctx.fillStyle = c.mood.color;
    ctx.fillRect(W / 2 - 120, y - 28, 240, 56);
    ctx.fillStyle = INK;
    ctx.font = font(32);
    ctx.fillText(c.mood.label, W / 2, y);
    y += 88;
  }
  if (c.line) {
    // 한 줄 기록은 NOTE_MAX(80자) 이내라 이 크기와 폭이면 세 줄 안에 다 든다(테스트가 확인한다)
    for (const l of wrapText(c.line.slice(0, NOTE_MAX), LINE_TEXT.fontSize, W * LINE_TEXT.widthRatio, measure).slice(0, LINE_TEXT.maxLines)) {
      ctx.fillStyle = INK_2;
      ctx.font = font(LINE_TEXT.fontSize, 400);
      ctx.fillText(l, W / 2, y);
      y += LINE_TEXT.fontSize * 1.45;
    }
  }

  const bottom = H - margin - 96;
  if (c.face) ctx.drawImage(c.face, W / 2 - 80, bottom - 200, 160, 160);
  ctx.fillStyle = INK_2;
  ctx.font = font(34, 400);
  ctx.fillText(c.from, W / 2, bottom);
  ctx.font = font(26, 400);
  ctx.fillText(c.appName, W / 2, bottom + 48);
  return { fits: fit.fits };
}
