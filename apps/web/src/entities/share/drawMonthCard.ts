import { SHARE_SIZES, type DayCell, type Mood, type ShareRatio } from "@fumineko/domain";
import { ColorBg, ColorBrown, ColorInk, ColorInk2, ColorInk3, ColorMood1, ColorMood2, ColorMood3, ColorMood4, ColorMood5, ColorRestStamp, ColorStampMark, ColorWallFlower } from "@fumineko/tokens";

export interface MonthCardContent {
  ratio: ShareRatio;
  /** 눈썹 라벨(NOVEMBER 2026), 제목(11월의 후미), 요약(편지 18통을 맡겼어요.) */
  eyebrow: string;
  title: string;
  summary: string;
  /** 일요일 시작 달력에서 1일 앞 빈칸 수와 날짜마다 칸 상태 */
  leadingBlanks: number;
  days: readonly DayCell[];
  /** 달력 아래 후미의 한 줄(11월도 수고했어.)과 서명(후미가) */
  cheer: string;
  sign: string;
  wordmark: string;
  /** 언어별 글꼴 이름(CSS font-family 값), 숫자와 라벨용 라틴 글꼴, 후미의 말에 쓰는 손글씨 */
  fontFamily: string;
  latinFamily: string;
  handFamily: string;
  /** 캐릭터 얼굴 그림. 다 불러온 이미지만 받는다 */
  face?: CanvasImageSource | undefined;
}

const MOOD_COLORS: Record<Mood, string> = { 1: ColorMood1, 2: ColorMood2, 3: ColorMood3, 4: ColorMood4, 5: ColorMood5 };

// 시안(360폭) 값에 3을 곱한 카드 픽셀. 스토리와 피드는 여백, 제목, 담장 폭, 후미의 말 크기만 다르다
const S = 3;
const LAYOUT = {
  story: { pad: [32, 24, 24], title: 26, calTop: 22, wall: 300, peek: 40, cheer: 30, sign: 15, foot: 60, face: 44 },
  feed: { pad: [22, 24, 18], title: 22, calTop: 8, wall: 200, peek: 30, cheer: 24, sign: 13, foot: 48, face: 36 },
} as const;
/** 제목과 후미의 말이 폭을 넘칠 때 줄여 가는 배율 */
const TITLE_SCALES = [1, 0.9, 0.8, 0.7, 0.6] as const;
const LABEL = 11;
/** 담장 칸: 날짜 숫자 줄과 그 아래 세로 우표(가로 5 : 세로 6) */
const DAY_NUM = 0.2;
const STAMP_W = 0.62;

/**
 * 월간 카드 한 장을 캔버스에 그린다. 위에 달 이름과 제목, 맡긴 편지 수, 그 아래 위젯 큰 달력과 같은 담장 달력(후미가 위 담장 너머로
 * 얼굴과 앞발을 내민다), 그 아래 후미의 손글씨 한 줄과 서명, 맨 아래 워드마크와 얼굴. 제목과 한 줄은 폭에 맞을 때까지 글자를 줄이고,
 * 그래도 넘치면 fits가 false다(테스트가 막는다).
 */
export function drawMonthCard(ctx: CanvasRenderingContext2D, c: MonthCardContent): { fits: boolean } {
  const { width: W, height: H } = SHARE_SIZES[c.ratio];
  const L = LAYOUT[c.ratio];
  const [padTop, padX, padBottom] = L.pad.map((v) => v * S) as [number, number, number];
  const inner = W - padX * 2;
  const font = (size: number, weight = 700, family = c.fontFamily) => `${weight} ${size}px ${family}`;
  const width = (text: string, size: number, weight = 700, family = c.fontFamily) => {
    ctx.font = font(size, weight, family);
    return ctx.measureText(text).width;
  };
  /** 폭에 맞는 가장 큰 크기. 가장 작게 줄여도 넘치면 undefined */
  const fitted = (text: string, base: number, family?: string) => TITLE_SCALES.map((k) => Math.round(base * S * k)).find((size) => width(text, size, 700, family) <= inner);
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
  const titleSize = fitted(c.title, L.title);
  ctx.font = font(titleSize ?? Math.round(L.title * S * TITLE_SCALES.at(-1)!));
  ctx.fillText(c.title, padX, y);
  y += L.title * 1.4 * S + 4 * S;
  ctx.fillStyle = ColorInk2;
  ctx.font = font(14 * S, 400);
  ctx.fillText(c.summary, padX, y);
  y += 20 * S + L.calTop * S;

  // 담장 달력: 위 담장 선 너머로 후미가 얼굴과 앞발을 내밀고, 칸마다 날짜 숫자와 세로 우표, 맨 아래 담장 선
  const wallW = L.wall * S;
  const wallX = (W - wallW) / 2;
  const col = wallW / 7;
  const numH = col * DAY_NUM;
  const stampW = col * STAMP_W;
  const stampH = (stampW * 6) / 5;
  const rowH = numH + stampH + col * 0.12;
  const line = 2 * S;
  const lineTop = y + L.peek * S;
  const rows = Math.ceil((c.leadingBlanks + c.days.length) / 7);
  // 후미는 그달 마지막으로 지난 날(기록, 쉼, 오늘)의 요일 열 위에 있다
  const lastSlot = c.days.reduce((last, d, i) => (d.state === "future" || d.state === "before" ? last : i), 0);
  const peekX = wallX + ((c.leadingBlanks + lastSlot) % 7) * col + col / 2;
  if (c.face) {
    const side = L.peek * 1.3 * S;
    ctx.drawImage(c.face, peekX - side / 2, lineTop - side * 0.82, side, side);
  }
  wallLine(ctx, wallX, lineTop + line / 2, wallW, line, "up");
  // 앞발 둘: 흰 둥근 발이 담장 선에 얹힌다. 선은 후미 얼굴 윤곽과 같은 굵기다
  const paw = L.peek * 0.24 * S;
  for (const dx of [-paw * 1.1, paw * 1.1]) {
    ctx.beginPath();
    ctx.roundRect(peekX + dx - paw / 2, lineTop - paw * 0.55, paw, paw * 0.9, paw / 2);
    ctx.fillStyle = ColorBg;
    ctx.fill();
    ctx.strokeStyle = ColorBrown;
    ctx.lineWidth = PAW_LINE * (L.peek / 40) * S;
    ctx.stroke();
  }
  const gridTop = lineTop + line + col * 0.16;
  ctx.textAlign = "center";
  c.days.forEach((day, i) => {
    const slot = c.leadingBlanks + i;
    const cx = wallX + (slot % 7) * col + col / 2;
    const top = gridTop + Math.floor(slot / 7) * rowH;
    ctx.fillStyle = day.state === "future" || day.state === "before" ? ColorInk3 : ColorInk;
    ctx.font = font(Math.round(numH * 0.82), 400, c.latinFamily);
    ctx.fillText(String(i + 1), cx, top);
    const x = cx - stampW / 2;
    const sy = top + numH;
    if (day.state === "recorded" || day.state === "rested") {
      ctx.fillStyle = day.state === "recorded" ? MOOD_COLORS[day.mood] : ColorRestStamp;
      ctx.fillRect(x, sy, stampW, stampH);
      // 우표: 화면의 우표와 같은 색과 흰 사각 점선. 칸이 작아 무늬 없이 그린다(S 우표처럼)
      ctx.strokeStyle = ColorStampMark;
      ctx.lineWidth = 1.2 * S;
      ctx.setLineDash([1.2 * S, 1.2 * S]);
      ctx.strokeRect(x + 1.6 * S, sy + 1.6 * S, stampW - 3.2 * S, stampH - 3.2 * S);
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = ColorWallFlower;
      ctx.lineWidth = S;
      ctx.setLineDash([2 * S, 1.5 * S]);
      ctx.strokeRect(x + S / 2, sy + S / 2, stampW - S, stampH - S);
      ctx.setLineDash([]);
    }
  });
  const wallBottom = gridTop + rows * rowH;
  wallLine(ctx, wallX, wallBottom + line / 2, wallW, line, "down");

  // 후미의 한 줄과 서명: 담장과 바닥 사이 가운데에 손글씨로
  const cheerSize = fitted(c.cheer, L.cheer, c.handFamily);
  const cheer = cheerSize ?? Math.round(L.cheer * S * TITLE_SCALES.at(-1)!);
  const sign = L.sign * S;
  const block = cheer * 1.2 + 6 * S + sign * 1.2;
  const msgTop = wallBottom + line + (footTop - wallBottom - line - block) / 2;
  ctx.fillStyle = ColorBrown;
  ctx.font = font(cheer, 700, c.handFamily);
  ctx.fillText(c.cheer, W / 2, msgTop);
  ctx.fillStyle = ColorInk2;
  ctx.font = font(sign, 700, c.handFamily);
  ctx.fillText(c.sign, W / 2, msgTop + cheer * 1.2 + 6 * S);
  ctx.textAlign = "left";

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
  // 담장과 한 줄이 바닥 선 위에 들어야 한다
  const fits = titleSize !== undefined && cheerSize !== undefined && msgTop >= wallBottom + line;
  return { fits };
}

/** 스토리 카드(빼꼼 40)의 앞발 선 굵기(1배 기준). 그 카드의 후미 얼굴 윤곽(160 크기 얼굴을 52로 줄인 것)과 같고, 얼굴과 앞발처럼 빼꼼 크기를 따라 줄어든다 */
const PAW_LINE = 1.3;

/** 담장 선이 휘는 정도(선 굵기에 대한 비율)와 베지어 제어점 자리(폭에 대한 비율). 끝은 가운데보다 조금 덜 돌아온다 */
const WALL_BOW = 0.4;
const WALL_CONTROLS = [0.3, 0.62] as const;
const WALL_END_LIFT = 0.3;

/** 담장 선: 화면 담장 달력처럼 끝이 둥글고 아주 살짝 휜 갈색 선. bow는 가운데가 휘는 방향이다 */
function wallLine(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, weight: number, bow: "up" | "down") {
  const sag = weight * WALL_BOW * (bow === "up" ? 1 : -1);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + width * WALL_CONTROLS[0], y - sag, x + width * WALL_CONTROLS[1], y - sag, x + width, y + sag * WALL_END_LIFT);
  ctx.strokeStyle = ColorBrown;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}
