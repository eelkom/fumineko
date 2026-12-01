import { NOTE_MAX, SHARE_SIZES, wrapText, type DayCell, type Mood, type ShareRatio } from "@fumineko/domain";
import { ColorBg, ColorBrown, ColorCream, ColorInk, ColorInk2, ColorInk3, ColorLine, ColorMood1, ColorMood2, ColorMood3, ColorMood4, ColorMood5, ColorRestStamp, ColorStampMark, ColorWallFlower } from "@fumineko/tokens";

export interface MonthCardContent {
  ratio: ShareRatio;
  /** 눈썹 라벨(NOVEMBER 2026), 제목(11월의 후미), 요약(편지 18통을 맡겼어요.) */
  eyebrow: string;
  title: string;
  summary: string;
  /** 일요일 시작 달력에서 1일 앞 빈칸 수와 날짜마다 칸 상태 */
  leadingBlanks: number;
  days: readonly DayCell[];
  /** 간직한 쪽지(최근 것부터). 한 줄은 사용자가 켰을 때만 담아 넘긴다 */
  notes: readonly { label: string; text: string; line?: string | undefined }[];
  wordmark: string;
  /** 언어별 글꼴 이름(CSS font-family 값)과 숫자, 라벨용 라틴 글꼴 */
  fontFamily: string;
  latinFamily: string;
  /** 캐릭터 얼굴 그림. 다 불러온 이미지만 받는다 */
  face?: CanvasImageSource | undefined;
}

/** 비율마다 넣는 간직한 쪽지 장수 */
export const MONTH_CARD_NOTES: Record<ShareRatio, number> = { story: 2, feed: 1 };

const MOOD_COLORS: Record<Mood, string> = { 1: ColorMood1, 2: ColorMood2, 3: ColorMood3, 4: ColorMood4, 5: ColorMood5 };

// 시안(360폭) 값에 3을 곱한 카드 픽셀. 스토리와 피드는 여백, 제목, 달력 칸, 쪽지 글 크기만 다르다
const S = 3;
const LAYOUT = {
  story: { pad: [32, 24, 24], title: 26, calTop: 22, cell: 22, gap: 3, notesTop: 20, notePad: 14, note: 17, foot: 60, face: 44 },
  feed: { pad: [22, 24, 18], title: 22, calTop: 14, cell: 16, gap: 2, notesTop: 12, notePad: 10, note: 15, foot: 48, face: 36 },
} as const;
/** 쪽지 글과 한 줄이 넘칠 때 줄여 가는 배율과 줄 수 상한 */
const NOTE_SCALES = [1, 0.9, 0.8] as const;
/** 제목이 폭을 넘칠 때 줄여 가는 배율 */
const TITLE_SCALES = [1, 0.9, 0.8, 0.7, 0.6] as const;
const NOTE_MAX_LINES = 3;
const LINE_SIZE = 13;
const LINE_MAX_LINES = 3;
const LABEL = 11;
/** 쪽지 글과 한 줄의 줄 높이(글자 크기의 배수). 높이 재기와 그리기가 함께 쓴다 */
const LINE_HEIGHT = 1.5;
/** 눈썹 라벨 한 줄과 그 아래 간격 */
const LABEL_BLOCK = (LABEL + 6) * S + 4 * S;

type Block = { label: string; lines: string[]; lineLines: string[]; size: number; lineSize: number };

/**
 * 월간 카드 한 장을 캔버스에 그린다. 위에 달 이름과 제목, 맡긴 편지 수, 그달 기분 색 담장 달력, 간직한 쪽지, 아래에 워드마크와 얼굴.
 * 제목(캐릭터 이름이 길 수 있다)은 폭에 맞을 때까지 글자를 줄인다. 쪽지가 넘치면 글자를 조금 줄여 보고, 그래도 넘치면
 * 오래된 쪽지부터 뺀다. 실제로 그린 쪽지 장수를 notes로 돌려준다. 제목이나 쪽지 한 장이 넘치면 fits가 false다(테스트가 막는다).
 */
export function drawMonthCard(ctx: CanvasRenderingContext2D, c: MonthCardContent): { fits: boolean; notes: number } {
  const { width: W, height: H } = SHARE_SIZES[c.ratio];
  const L = LAYOUT[c.ratio];
  const [padTop, padX, padBottom] = L.pad.map((v) => v * S) as [number, number, number];
  const inner = W - padX * 2;
  const font = (size: number, weight = 700, family = c.fontFamily) => `${weight} ${size}px ${family}`;
  const measure = (weight: number) => (text: string, size: number) => {
    ctx.font = font(size, weight);
    return ctx.measureText(text).width;
  };
  const label = (text: string, x: number, y: number, size: number, tracking: number) => {
    ctx.font = font(size, 400, c.latinFamily);
    ctx.letterSpacing = `${tracking * size}px`;
    ctx.fillText(text, x, y);
    ctx.letterSpacing = "0px";
  };
  const footTop = H - padBottom - L.foot * S;

  ctx.fillStyle = ColorBg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  // 머리: 눈썹, 제목, 요약
  let y = padTop;
  ctx.fillStyle = ColorInk3;
  label(c.eyebrow, padX, y, LABEL * S, 0.16);
  y += (LABEL + 6) * S + 6 * S;
  ctx.fillStyle = ColorInk;
  const titleSize = TITLE_SCALES.map((k) => Math.round(L.title * S * k)).find((size) => measure(700)(c.title, size) <= inner);
  ctx.font = font(titleSize ?? Math.round(L.title * S * TITLE_SCALES.at(-1)!));
  ctx.fillText(c.title, padX, y);
  y += L.title * 1.4 * S + 4 * S;
  ctx.fillStyle = ColorInk2;
  ctx.font = font(14 * S, 400);
  ctx.fillText(c.summary, padX, y);
  y += 20 * S + L.calTop * S;

  // 담장 달력: 크림 바탕에 갈색 테두리, 칸은 기록한 날 기분 색, 쉬는 날 쉰 날 색, 그 밖은 빈 칸
  const cell = L.cell * S;
  const gap = L.gap * S;
  const boxPad = 8 * S;
  const border = 2 * S;
  const rows = Math.ceil((c.leadingBlanks + c.days.length) / 7);
  const boxW = border * 2 + boxPad * 2 + cell * 7 + gap * 6;
  const boxH = border * 2 + boxPad * 2 + cell * rows + gap * (rows - 1);
  ctx.fillStyle = ColorBrown;
  ctx.fillRect(padX, y, boxW, boxH);
  ctx.fillStyle = ColorCream;
  ctx.fillRect(padX + border, y + border, boxW - border * 2, boxH - border * 2);
  c.days.forEach((day, i) => {
    const slot = c.leadingBlanks + i;
    const x = padX + border + boxPad + (slot % 7) * (cell + gap);
    const top = y + border + boxPad + Math.floor(slot / 7) * (cell + gap);
    if (day.state === "recorded" || day.state === "rested") {
      ctx.fillStyle = day.state === "recorded" ? MOOD_COLORS[day.mood] : ColorRestStamp;
      ctx.fillRect(x, top, cell, cell);
      // 우표: 화면의 우표와 같은 색과 흰 사각 점선. 칸이 작아 무늬 없이 그린다(S 우표처럼)
      ctx.strokeStyle = ColorStampMark;
      ctx.lineWidth = 1.5 * S;
      ctx.setLineDash([1.5 * S, 1.5 * S]);
      ctx.strokeRect(x + 0.75 * S, top + 0.75 * S, cell - 1.5 * S, cell - 1.5 * S);
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = ColorWallFlower;
      ctx.lineWidth = S;
      ctx.strokeRect(x + S / 2, top + S / 2, cell - S, cell - S);
    }
  });

  // 간직한 쪽지: 다 들어갈 때까지 글자를 줄인다
  const notesTop = y + boxH + L.notesTop * S;
  const pad = L.notePad * S;
  const { blocks, fits } = fitNotes(c.notes, footTop - notesTop, pad, L.note, inner, measure);
  y = notesTop;
  for (const b of blocks) {
    ctx.fillStyle = ColorLine;
    ctx.fillRect(padX, y, inner, S);
    let ty = y + S + pad;
    ctx.fillStyle = ColorInk3;
    label(b.label, padX, ty, LABEL * S, 0.16);
    ty += LABEL_BLOCK;
    ctx.fillStyle = ColorInk;
    ctx.font = font(b.size);
    for (const line of b.lines) {
      ctx.fillText(line, padX, ty);
      ty += b.size * LINE_HEIGHT;
    }
    ctx.fillStyle = ColorInk2;
    ctx.font = font(b.lineSize, 400);
    for (const line of b.lineLines) {
      ctx.fillText(line, padX, ty);
      ty += b.lineSize * LINE_HEIGHT;
    }
    y += blockHeight(b, pad);
  }

  // 바닥: 굵은 검은 선 위 워드마크와 얼굴
  ctx.fillStyle = ColorInk;
  ctx.fillRect(padX, footTop, inner, 2 * S);
  ctx.textBaseline = "bottom";
  ctx.font = font(13 * S, 700, c.latinFamily);
  ctx.letterSpacing = `${0.28 * 13 * S}px`;
  ctx.fillText(c.wordmark, padX, H - padBottom - 6 * S);
  ctx.letterSpacing = "0px";
  if (c.face) {
    const side = L.face * S;
    ctx.drawImage(c.face, padX + inner - side, H - padBottom - side, side, side);
  }
  return { fits: fits && titleSize !== undefined, notes: blocks.length };
}

/** 쪽지 한 칸의 높이: 위 헤어라인, 위아래 안쪽 여백, 눈썹, 쪽지 글, 켰으면 한 줄 */
function blockHeight(b: Block, pad: number): number {
  return S + pad * 2 + LABEL_BLOCK + (b.lines.length * b.size + b.lineLines.length * b.lineSize) * LINE_HEIGHT;
}

/**
 * 쪽지 칸들을 남은 높이(budget) 안에 맞춘다. 글자를 조금씩 줄여 보고, 그래도 넘치면 오래된 쪽지부터 하나씩 뺀다
 * (글자를 읽기 어려울 만큼 줄이지 않는다). 한 장으로도 넘치면 fits가 false다.
 */
function fitNotes(
  notes: MonthCardContent["notes"],
  budget: number,
  pad: number,
  noteSize: number,
  width: number,
  measure: (weight: number) => (text: string, size: number) => number,
): { blocks: Block[]; fits: boolean } {
  let blocks: Block[] = [];
  for (let count = notes.length; count > 0; count--) {
    for (const scale of NOTE_SCALES) {
      const size = Math.round(noteSize * S * scale);
      const lineSize = Math.round(LINE_SIZE * S * scale);
      blocks = notes.slice(0, count).map((n) => ({
        label: n.label,
        lines: wrapText(n.text, size, width, measure(700)),
        lineLines: n.line ? wrapText(Array.from(n.line).slice(0, NOTE_MAX).join(""), lineSize, width, measure(400)) : [],
        size,
        lineSize,
      }));
      const height = blocks.reduce((sum, b) => sum + blockHeight(b, pad), 0);
      const withinLines = blocks.every((b) => b.lines.length <= NOTE_MAX_LINES && b.lineLines.length <= LINE_MAX_LINES);
      if (withinLines && height <= budget) return { blocks, fits: true };
    }
  }
  return { blocks, fits: notes.length === 0 };
}
