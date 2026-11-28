import { NOTE_CARD_TEXT, NOTE_MAX, SHARE_SIZES, wrapText, type ShareRatio } from "@fumineko/domain";
import { ColorBg, ColorBrown, ColorCollar, ColorCream, ColorInk, ColorInk2, ColorRest } from "@fumineko/tokens";

/** 캔버스에 옮길 그림 한 장과 그 그림의 원래 크기(CSS px) */
export interface CardImage {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface NoteCardContent {
  ratio: ShareRatio;
  note: string;
  /** 아래 서명 줄(후미의 쪽지)과 앱 이름 */
  from: string;
  appName: string;
  /** 사용자가 켰을 때만 넣는 한 줄 */
  line?: string | undefined;
  /** 기분을 켰을 때만 그날 기분 색. 오른쪽 위 우표 바탕이 된다(마디 색은 무대 그림이 이미 지닌다) */
  moodColor?: string | undefined;
  /** 소인 안 두 줄: 우체국 이름과 날짜(YYYY.MM.DD) */
  postmark: { office: string; date: string };
  /** 화면 글꼴(날짜, 앱 이름, 한 줄)과 후미의 말(답장, 서명)에 쓰는 손글씨(CSS font-family 값) */
  fontFamily: string;
  handFamily: string;
  /** 얼굴 우표에 넣는 캐릭터 얼굴 */
  face?: CanvasImageSource | undefined;
  /** 엽서 그림 면: 그 시각의 골목(그림 면과 같은 비율로 그린 것)과 지금 길이의 캐릭터 전신 */
  alley?: CanvasImageSource | undefined;
  pet?: CardImage | undefined;
  /** 짝꿍이 있으면 그 보통 몸. 담장 갓돌 위 왼쪽에 앉힌다 */
  companion?: CardImage | undefined;
}

const PAPER = ColorCream;
const INK = ColorInk;
const INK_2 = ColorInk2;
/** 한 줄 기록(80자 이내)이 다 들어가는 글자 크기, 폭, 줄 수 */
export const LINE_TEXT = { fontSize: 32, widthRatio: 0.84, maxLines: 3 } as const;

/**
 * 엽서 그림 면의 자리(카드 px). 위아래는 스토리에서 화면 글자(계정 이름, 답장 칸)에 가리지 않게 비운다.
 * 무대 폭 420(오늘 화면 무대의 그림 폭)을 그림 면 폭에 맞춘 배율로 캐릭터를 그린다
 */
export const POSTCARD = {
  pad: 64,
  top: { story: 200, feed: 64 },
  pictureHeight: { story: 820, feed: 560 },
  /** 서명 줄의 아래에서 높이. 그 위 64까지가 답장 글 자리다 */
  signFromBottom: { story: 160, feed: 112 },
  stageWidth: 420,
  /** 오늘 무대처럼 캐릭터 발(그림 y=108)은 무대 아래에서 22, 머리는 오른쪽 끝에서 68 안쪽 */
  feetFromBottom: 22,
  feetY: 108,
  headInset: 68,
  /** 짝꿍은 오늘 무대처럼 담장 갓돌(무대 아래에서 72) 위 왼쪽 8에, 키 54로 앉는다 */
  wallFromBottom: 72,
  companionHeight: 54,
  companionLeft: 8,
  /** 그림 면 오른쪽 위 얼굴 우표(톱니 테두리 안에 우표 바탕과 얼굴) */
  stamp: { width: 132, height: 156, inset: 24 },
  /** 그림 면 아래 왼쪽 모서리에 걸친 소인(원)과 오른쪽으로 이어지는 물결 */
  postmark: { x: 160, overlap: 8, r: 84, wave: 280 },
  /** 소인 아래 답장 글 자리의 위아래 틈 */
  textGap: 40,
  signGap: 64,
} as const;

const LEADING = 1.45;

/** 소인에 찍는 날짜. 언어와 상관없이 YYYY.MM.DD */
export const postmarkDate = (date: string): string => date.replaceAll("-", ".");

/** 엽서 그림 면의 위치와 크기. 숨겨 그리는 골목을 이 비율로 그린다 */
export function pictureRect(ratio: ShareRatio) {
  const { width } = SHARE_SIZES[ratio];
  return { x: POSTCARD.pad, y: POSTCARD.top[ratio], width: width - POSTCARD.pad * 2, height: POSTCARD.pictureHeight[ratio] };
}

/**
 * 글꼴 목록(CSS font-family 값)에서 첫 글꼴만 꺼낸다. 따옴표까지 CSS 값 그대로 돌려주고, 비어 있으면 sans-serif.
 * next/font의 목록 뒤쪽 대체 글꼴은 기기의 Arial(local)을 가리켜, Arial이 없는 기기에서는 불러오지 못한다.
 * 목록 전체로 document.fonts.load를 부르면 그 하나 때문에 거부되므로, 불러오기와 확인은 첫 글꼴로만 한다.
 */
export function primaryFontFamily(families: string): string {
  return families.trim().match(/^("[^"]*"|'[^']*'|[^,]+)/)?.[1]?.trim() || "sans-serif";
}

/** 카드 비율의 캔버스 크기. 그리기 전에 부르는 쪽이 캔버스에 맞춘다 */
export const cardSize = (ratio: ShareRatio) => SHARE_SIZES[ratio];

/**
 * 받은 답장 엽서 한 장을 캔버스에 그린다. 바깥 액자 없이 엽서가 카드 전체다.
 * 위는 그 시각의 골목 무대와 지금 길이의 후미(허리가 길면 줄이지 않고 꼬리 쪽이 그림 면 밖으로 이어진다), 짝꿍이 있으면 담장 위의 짝꿍, 오른쪽 위는 후미 얼굴 우표,
 * 그림 면 아래 모서리에 "후미 우체국" 소인, 그 아래 손글씨 답장, 맨 아래 서명과 앱 이름. 길이 숫자는 없다.
 * 답장 글은 도메인의 맞추기 규칙으로 크기와 줄을 정해 가장 긴 답장도 엽서 안에 든다. fits로 그 결과를 돌려준다.
 */
export function drawNoteCard(ctx: CanvasRenderingContext2D, c: NoteCardContent): { fits: boolean } {
  const { width: W, height: H } = SHARE_SIZES[c.ratio];
  const font = (size: number, weight = 400) => `${weight} ${size}px ${c.fontFamily}`;
  const hand = (size: number, weight = 700) => `${weight} ${size}px ${c.handFamily}`;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  const pic = pictureRect(c.ratio);
  ctx.save();
  ctx.beginPath();
  ctx.rect(pic.x, pic.y, pic.width, pic.height);
  ctx.clip();
  if (c.alley) ctx.drawImage(c.alley, pic.x, pic.y, pic.width, pic.height);
  if (c.pet) {
    const k = pic.width / POSTCARD.stageWidth;
    const pw = c.pet.width * k;
    const ph = c.pet.height * k;
    const feet = pic.y + pic.height - POSTCARD.feetFromBottom * k;
    ctx.drawImage(c.pet.image, pic.x + pic.width - POSTCARD.headInset * k - pw, feet - POSTCARD.feetY * k, pw, ph);
  }
  if (c.companion) {
    const k = pic.width / POSTCARD.stageWidth;
    const ch = POSTCARD.companionHeight * k;
    const cw = (c.companion.width / c.companion.height) * ch;
    const cap = pic.y + pic.height - POSTCARD.wallFromBottom * k;
    ctx.drawImage(c.companion.image, pic.x + POSTCARD.companionLeft * k, cap - (POSTCARD.feetY / c.companion.height) * ch, cw, ch);
  }
  ctx.restore();
  ctx.strokeStyle = ColorBrown;
  ctx.lineWidth = 3;
  ctx.strokeRect(pic.x, pic.y, pic.width, pic.height);

  // 오른쪽 위 얼굴 우표. 기분을 켜면 우표 바탕이 기분 색, 끄면 종이색
  const stamp = { w: POSTCARD.stamp.width, h: POSTCARD.stamp.height };
  const sx = pic.x + pic.width - stamp.w - POSTCARD.stamp.inset;
  const sy = pic.y + POSTCARD.stamp.inset;
  perforated(ctx, sx, sy, stamp.w, stamp.h);
  ctx.fillStyle = c.moodColor ?? ColorRest;
  ctx.fillRect(sx + 12, sy + 12, stamp.w - 24, stamp.h - 46);
  if (c.face) ctx.drawImage(c.face, sx + 18, sy + 14, stamp.w - 36, stamp.w - 36);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ColorCollar;
  ctx.font = font(18, 700);
  ctx.fillText(c.appName, sx + stamp.w / 2, sy + stamp.h - 20);

  // 그림 면 아래 왼쪽 모서리에 걸친 소인과 물결 세 줄
  const pm = { x: pic.x + POSTCARD.postmark.x, y: pic.y + pic.height + POSTCARD.postmark.overlap, r: POSTCARD.postmark.r };
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = ColorBrown;
  ctx.fillStyle = ColorBrown;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pm.x, pm.y, pm.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = font(22, 700);
  ctx.fillText(c.postmark.office, pm.x, pm.y - 20);
  ctx.font = font(28, 700);
  ctx.fillText(c.postmark.date, pm.x, pm.y + 20);
  for (let i = 0; i < 3; i++) {
    const y = pm.y - 26 + i * 26;
    ctx.beginPath();
    for (let x = pm.x + pm.r + 12; x < pm.x + pm.r + POSTCARD.postmark.wave; x += 4) ctx.lineTo(x, y + Math.sin((x - pm.x) / 14) * 6);
    ctx.stroke();
  }
  ctx.restore();

  // 손글씨 답장. 소인 아래부터 서명 줄 위까지의 가운데에 놓는다. 켠 한 줄은 그 아래 화면 글꼴로
  const lines = c.line
    ? wrapText(c.line.slice(0, NOTE_MAX), LINE_TEXT.fontSize, W * LINE_TEXT.widthRatio, (t, s) => {
        ctx.font = font(s);
        return ctx.measureText(t).width;
      }).slice(0, LINE_TEXT.maxLines)
    : [];
  const lineBlock = lines.length ? 40 + lines.length * LINE_TEXT.fontSize * 1.45 : 0;
  const top = pm.y + pm.r + POSTCARD.textGap;
  const signY = H - POSTCARD.signFromBottom[c.ratio];
  const bottom = signY - POSTCARD.signGap;
  const fit = fitNote(c.note, W * NOTE_CARD_TEXT.widthRatio, bottom - top - lineBlock, (t, s) => {
    ctx.font = hand(s);
    return ctx.measureText(t).width;
  });
  const lineHeight = fit.fontSize * LEADING;
  const block = fit.lines.length * lineHeight + lineBlock;
  const blockTop = Math.max(top, (top + bottom) / 2 - block / 2);
  ctx.fillStyle = INK;
  ctx.font = hand(fit.fontSize);
  fit.lines.forEach((l, i) => ctx.fillText(l, W / 2, blockTop + lineHeight * (i + 0.5)));
  let y = blockTop + fit.lines.length * lineHeight + 40;
  ctx.fillStyle = INK_2;
  ctx.font = font(LINE_TEXT.fontSize);
  for (const l of lines) {
    ctx.fillText(l, W / 2, y + LINE_TEXT.fontSize * 0.7);
    y += LINE_TEXT.fontSize * 1.45;
  }

  // 맨 아래 왼쪽: 손글씨 서명과 앱 이름
  ctx.textAlign = "left";
  ctx.fillStyle = INK_2;
  ctx.font = hand(44);
  ctx.fillText(c.from, pic.x + 8, signY);
  ctx.font = font(24);
  ctx.fillText(c.appName, pic.x + 8, signY + 48);
  return { fits: fit.fits && blockTop + block <= bottom };
}

/**
 * 답장 글의 크기와 줄. 도메인의 글자 크기 단계(큰 것부터)와 줄 수 상한을 따르되, 엽서에서는 글 자리 높이에도 들어야 한다.
 * 가장 작은 크기로도 넘치면 그 크기로 두고 fits를 false로 돌려준다
 */
function fitNote(text: string, maxWidth: number, maxHeight: number, measure: (text: string, size: number) => number) {
  for (const fontSize of NOTE_CARD_TEXT.fontSizes) {
    const lines = wrapText(text, fontSize, maxWidth, measure);
    if (lines.length <= NOTE_CARD_TEXT.maxLines && lines.length * fontSize * LEADING <= maxHeight) return { fontSize, lines, fits: true };
  }
  const fontSize = NOTE_CARD_TEXT.fontSizes.at(-1)!;
  return { fontSize, lines: wrapText(text, fontSize, maxWidth, measure), fits: false };
}

/** 톱니 테두리 흰 우표 바탕. 톱니는 엽서 종이색 동그라미로 판다 */
function perforated(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 7) {
  ctx.fillStyle = ColorBg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAPER;
  const dot = (cx: number, cy: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const nx = Math.round(w / (r * 3));
  const ny = Math.round(h / (r * 3));
  for (let i = 0; i <= nx; i++) {
    dot(x + (i * w) / nx, y);
    dot(x + (i * w) / nx, y + h);
  }
  for (let i = 0; i <= ny; i++) {
    dot(x, y + (i * h) / ny);
    dot(x + w, y + (i * h) / ny);
  }
}
