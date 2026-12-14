import { SHARE_SIZES, wrapText, type ShareRatio } from "@fumineko/domain";
import { ColorBrown, ColorCream, ColorInk3, ColorRestStamp, ColorStage } from "@fumineko/tokens";

export interface YardCardContent {
  ratio: ShareRatio;
  /** 버튼 없이 다시 그린 마당 무대 한 장(화면 무대와 같은 비율). 없으면 흰 무대만 그린다 */
  stage?: CanvasImageSource | undefined;
  /** 우표에 넣는 얼굴(지금 마당의 첫 친구, 없으면 후미)과 우표 바탕(오늘 기분 색, 없으면 흰색) */
  face?: CanvasImageSource | undefined;
  stampColor?: string | undefined;
  /** 소인 안 두 줄: 우체국 이름과 날짜(YYYY.MM.DD) */
  postmark: { office: string; date: string };
  /** 단골이 적은 한 줄. 비우면 그 자리를 비운다 */
  message: string;
  /** 왼쪽 아래 두 줄: 마당 이름(손글씨)과 앱 이름 */
  title: string;
  appName: string;
  /** 앱 글꼴(소인, 앱 이름)과 손글씨(메시지, 마당 이름)의 CSS font-family 값 */
  fontFamily: string;
  handFamily: string;
}

/** Figma 카드(360 폭)를 1080 원본으로 키우는 배율 */
export const YARD_CARD_SCALE = SHARE_SIZES.story.width / 360;

/**
 * 마당 찍기 카드의 자리(Figma 9:16 252:12171, 3:4 252:12310, 360 폭 기준). 피드는 무대가 270 높이라
 * 무대 그림(320x317.2)의 위 40을 잘라 보인다. 우표는 무대 오른쪽 위, 소인은 무대 왼쪽 아래 모서리에 걸친다
 */
export const YARD_CARD = {
  stage: { story: { x: 20, y: 40, width: 320, height: 330 }, feed: { x: 20, y: 20, width: 320, height: 270 } },
  /** 무대 그림을 무대 칸 위끝에서 얼마나 올려 그리는가 */
  artLift: { story: 0, feed: 40 },
  art: { width: 320, height: 317.2 },
  /** -4도 기운 우표(54x62)의 가운데, 안쪽 칸(44x40, 위왼 5), 앱 이름 줄 가운데(우표 위끝에서 52) */
  stamp: { cx: { story: 304.8, feed: 304.8 }, cy: { story: 60.8, feed: 40.8 }, width: 54, height: 62, inset: 5, inner: { width: 44, height: 40 }, labelY: 52, rotate: -4 },
  /** 소인 원(가운데, 반지름)과 그 오른쪽 물결 세 줄(왼끝, 첫 줄 가운데 y, 줄 사이, 길이) */
  postmark: { cx: 64, cy: { story: 372, feed: 292 }, r: 36, waveX: 106, waveY: { story: 364, feed: 284 }, waveGap: 9, waveLength: 84 },
  /**
   * 손글씨 메시지: 가운데 맞춤 두 줄까지. 글자 크기는 Figma 값(스토리 26, 피드 22)에서 시작해 두 줄에 다 들 때까지 2씩 줄이고(가장 작게 14),
   * 줄 높이는 글자 크기에 맞춰 같은 비율로 준다
   */
  message: { top: { story: 430, feed: 332 }, fontSize: { story: 26, feed: 22 }, minFontSize: 14, step: 2, leading: { story: 36 / 26, feed: 31 / 22 }, width: 280, maxLines: 2 },
  /** 왼쪽 아래 마당 이름(손글씨 16)과 앱 이름(10) 줄의 위끝 */
  footer: { x: 20, titleTop: { story: 580, feed: 432 }, appTop: { story: 604, feed: 454 } },
  /** 글자 크기(360 기준): 우표 앱 이름, 소인 우체국과 날짜, 마당 이름, 앱 이름 */
  fonts: { stampLabel: 7, office: 8, date: 10, title: 16, appName: 10 },
  /** 물결 한 마디의 폭과 높낮이 */
  wave: { step: 14, bend: 2.67 },
} as const;

/** 카드 가운데(360 기준) */
const CENTER_X = 180;

/** 메시지가 두 줄에 다 드는 글자 크기와 줄. 가장 작게 줄여도 넘치면 두 줄까지만 쓰고 fits가 거짓이다 */
export function fitYardMessage(text: string, ratio: ShareRatio, measure: (text: string, fontSize: number) => number): { fontSize: number; lines: string[]; fits: boolean } {
  const m = YARD_CARD.message;
  if (!text) return { fontSize: m.fontSize[ratio], lines: [], fits: true };
  for (let size = m.fontSize[ratio]; size >= m.minFontSize; size -= m.step) {
    const lines = wrapText(text, size, m.width, measure);
    if (lines.length <= m.maxLines) return { fontSize: size, lines, fits: true };
  }
  const lines = wrapText(text, m.minFontSize, m.width, measure);
  return { fontSize: m.minFontSize, lines: lines.slice(0, m.maxLines), fits: false };
}

/** 카드 한 장을 그린다. 메시지가 두 줄에 다 들지 않으면 fits가 거짓이다 */
export function drawYardCard(ctx: CanvasRenderingContext2D, c: YardCardContent): { fits: boolean } {
  const { width, height } = SHARE_SIZES[c.ratio];
  const s = YARD_CARD_SCALE;
  const font = (size: number, weight: number, family = c.fontFamily) => `${weight} ${size * s}px ${family}`;
  ctx.fillStyle = ColorCream;
  ctx.fillRect(0, 0, width, height);

  // 테두리 무대와 그 안의 마당 그림
  const box = YARD_CARD.stage[c.ratio];
  ctx.fillStyle = ColorStage;
  ctx.fillRect(box.x * s, box.y * s, box.width * s, box.height * s);
  if (c.stage) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x * s, box.y * s, box.width * s, box.height * s);
    ctx.clip();
    ctx.drawImage(c.stage, box.x * s, (box.y - YARD_CARD.artLift[c.ratio]) * s, YARD_CARD.art.width * s, YARD_CARD.art.height * s);
    ctx.restore();
  }
  ctx.strokeStyle = ColorBrown;
  ctx.lineWidth = s;
  ctx.strokeRect((box.x + 0.5) * s, (box.y + 0.5) * s, (box.width - 1) * s, (box.height - 1) * s);

  // 기운 우표: 흰 바탕에 점선 테, 안쪽 칸에 바탕색과 얼굴, 아래에 앱 이름
  const st = YARD_CARD.stamp;
  ctx.save();
  ctx.translate(st.cx[c.ratio] * s, st.cy[c.ratio] * s);
  ctx.rotate((st.rotate * Math.PI) / 180);
  ctx.translate((-st.width / 2) * s, (-st.height / 2) * s);
  ctx.fillStyle = ColorStage;
  ctx.fillRect(0, 0, st.width * s, st.height * s);
  ctx.strokeStyle = ColorRestStamp;
  ctx.setLineDash([2 * s, 2 * s]);
  ctx.strokeRect(0.5 * s, 0.5 * s, (st.width - 1) * s, (st.height - 1) * s);
  ctx.setLineDash([]);
  ctx.fillStyle = c.stampColor ?? ColorStage;
  ctx.fillRect(st.inset * s, st.inset * s, st.inner.width * s, st.inner.height * s);
  if (c.face) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(st.inset * s, st.inset * s, st.inner.width * s, st.inner.height * s);
    ctx.clip();
    const side = st.inner.height * s;
    ctx.drawImage(c.face, (st.inset + (st.inner.width - st.inner.height) / 2) * s, st.inset * s, side, side);
    ctx.restore();
  }
  ctx.fillStyle = ColorBrown;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font(YARD_CARD.fonts.stampLabel, 700);
  ctx.fillText(c.appName, (st.width / 2) * s, st.labelY * s);
  ctx.restore();

  // 소인: 원 안에 우체국과 날짜, 오른쪽으로 물결 세 줄
  const pm = YARD_CARD.postmark;
  ctx.strokeStyle = ColorBrown;
  ctx.fillStyle = ColorBrown;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.arc(pm.cx * s, pm.cy[c.ratio] * s, (pm.r - 0.6) * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font(YARD_CARD.fonts.office, 700);
  ctx.fillText(c.postmark.office, pm.cx * s, (pm.cy[c.ratio] - 9) * s);
  ctx.font = font(YARD_CARD.fonts.date, 700);
  ctx.fillText(c.postmark.date, pm.cx * s, (pm.cy[c.ratio] + 6) * s);
  ctx.lineWidth = s;
  for (let i = 0; i < 3; i++) {
    const y = (pm.waveY[c.ratio] + i * pm.waveGap) * s;
    ctx.beginPath();
    ctx.moveTo(pm.waveX * s, y);
    const { step, bend } = YARD_CARD.wave;
    for (let k = 0; k < pm.waveLength / step; k++) {
      const x0 = (pm.waveX + k * step) * s;
      const dy = (k % 2 === 0 ? -bend : bend) * s;
      ctx.bezierCurveTo(x0 + (step / 3) * s, y + dy, x0 + ((step * 2) / 3) * s, y + dy, x0 + step * s, y);
    }
    ctx.stroke();
  }

  // 가운데 손글씨 메시지. 360 기준으로 재고 3배로 쓴다
  const msg = YARD_CARD.message;
  const fit = fitYardMessage(c.message, c.ratio, (text, size) => {
    ctx.font = font(size, 700, c.handFamily);
    return ctx.measureText(text).width / s;
  });
  ctx.font = font(fit.fontSize, 700, c.handFamily);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineHeight = fit.fontSize * msg.leading[c.ratio];
  fit.lines.forEach((line, i) => {
    ctx.fillText(line, CENTER_X * s, (msg.top[c.ratio] + lineHeight * (i + 0.5)) * s);
  });

  // 왼쪽 아래 마당 이름과 앱 이름
  const ft = YARD_CARD.footer;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = font(YARD_CARD.fonts.title, 700, c.handFamily);
  ctx.fillText(c.title, ft.x * s, ft.titleTop[c.ratio] * s);
  ctx.fillStyle = ColorInk3;
  ctx.font = font(YARD_CARD.fonts.appName, 400);
  ctx.fillText(c.appName, ft.x * s, ft.appTop[c.ratio] * s);
  return { fits: fit.fits };
}
