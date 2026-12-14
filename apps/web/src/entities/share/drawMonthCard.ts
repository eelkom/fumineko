import { SHARE_SIZES, type DayCell, type Mood, type ShareRatio } from "@fumineko/domain";
import { dayStampFace, type StampFace } from "@/entities/stamp/Stamp";
import { ColorBg, ColorBrown, ColorInk, ColorInk2, ColorInk3, ColorMood1, ColorMood2, ColorMood3, ColorMood4, ColorMood5, ColorRestStamp, ColorStampMark, ColorWallFlower, ColorWallInk } from "@fumineko/tokens";

export interface MonthCardContent {
  ratio: ShareRatio;
  /** 눈썹 라벨(NOVEMBER 2026), 제목(11월의 후미), 요약(편지 18통을 맡겼어요.) */
  eyebrow: string;
  title: string;
  summary: string;
  /** 일요일 시작 달력에서 1일 앞 빈칸 수와 날짜마다 칸 상태, 오늘(YYYY-MM-DD, 그달이 아니면 칸에 없다) */
  leadingBlanks: number;
  today?: string | undefined;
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
  /** 요일 이름(일요일부터 일곱, 그 언어의 짧은 이름) */
  weekdays?: readonly string[] | undefined;
  /** 화면 담장 달력과 같은 후미 그림: 선 뒤 머리, 선 위 앞발, 아래 선 밑 꼬리. 다 불러온 것만 받고, 머리가 없으면 얼굴 그림으로 대신한다 */
  art?: Partial<Record<CardArtPart, CanvasImageSource | undefined>> | undefined;
  /** 화면 달력과 같은 우표 그림(기분 다섯, 달, 빈 틀). 다 불러온 것만 받고, 없는 우표는 같은 색 면과 점선으로 대신 그린다 */
  stamps?: Partial<Record<StampFace, CanvasImageSource>> | undefined;
}

/** 기분마다 카드에 칠하는 색 */
export const MOOD_COLORS: Record<Mood, string> = { 1: ColorMood1, 2: ColorMood2, 3: ColorMood3, 4: ColorMood4, 5: ColorMood5 };

// 시안(360폭) 값에 3을 곱한 카드 픽셀. 스토리와 피드는 여백, 제목, 담장 폭, 후미의 말 크기만 다르다. 6줄 달인 달은 담장을 wall6으로 줄여 한 줄이 든다
const S = 3;
const LAYOUT = {
  story: { pad: [32, 24, 24], title: 26, calTop: 22, wall: 300, wall6: 280, cheer: 30, sign: 15, foot: 60, face: 44 },
  feed: { pad: [22, 24, 18], title: 22, calTop: 8, wall: 214, wall6: 184, cheer: 24, sign: 13, foot: 48, face: 36 },
} as const;
/** 제목과 후미의 말이 폭을 넘칠 때 줄여 가는 배율 */
const TITLE_SCALES = [1, 0.9, 0.8, 0.7, 0.6] as const;
const LABEL = 11;
/** 화면 담장 달력에서 카드로 옮기는 후미 그림 셋. 넘기는 쪽은 그림마다 data-art에 이 이름을 단다 */
export const CARD_ART_PARTS = ["peekBack", "peekFront", "legs"] as const;
export type CardArtPart = (typeof CARD_ART_PARTS)[number];

/**
 * 화면 돌아보기 담장 달력의 치수(px, WallCalendar.module.css와 DayStamp.module.css, WallLegs.module.css).
 * 위 여백(머리 그림), 선, 요일 줄, 날 칸(숫자 13, 틈 5, 우표 24×29, 줄 사이 2), 아래 여백(꼬리 그림)
 */
const APP = {
  width: 322,
  line: 2,
  padTop: 51.2,
  padBottom: 25.2,
  weekPad: 6,
  weekLine: 15,
  daysPad: 6,
  daysEnd: 10,
  font: 11,
  numLine: 13,
  stampGap: 5,
  row: 47,
  rowGap: 2,
  stamp: { width: 24, height: 29 },
  bar: { width: 16, height: 2.8, gap: 0.5 },
  peek: { width: 67.6, height: 52.9, center: 33.8 },
  legs: { width: 89.6, height: 25.2, center: 32.55 },
} as const;
/** 이 요일(목요일)부터는 꼬리를 왼쪽으로 돌린다(화면 달력과 같다) */
const TAIL_FLIP_FROM = 4;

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

  // 담장 달력: 화면 돌아보기 달력(칸 46의 322 폭)을 카드 담장 폭에 맞춰 그대로 키운다. u는 화면 1px의 카드 픽셀
  const rows = Math.ceil((c.leadingBlanks + c.days.length) / 7);
  const wallW = (rows > 5 ? L.wall6 : L.wall) * S;
  const wallX = (W - wallW) / 2;
  const u = wallW / APP.width;
  const col = wallW / 7;
  const line = APP.line * u;
  const lineTop = y + APP.padTop * u;
  // 후미는 그달 마지막으로 지난 날(기록, 쉼, 오늘)의 요일 열 위에 있다
  const lastSlot = c.days.reduce((last, d, i) => (d.state === "future" || d.state === "before" ? last : i), 0);
  const peekCol = (c.leadingBlanks + lastSlot) % 7;
  const peekX = wallX + peekCol * col + col / 2;
  const art = c.art;
  // 머리(선 뒤), 위 담장 선, 앞발(선 위) 순서로 화면과 같은 겹침을 만든다
  if (art?.peekBack) ctx.drawImage(art.peekBack, peekX - APP.peek.center * u, y, APP.peek.width * u, APP.peek.height * u);
  else if (c.face) {
    const side = APP.peek.height * 0.9 * u;
    ctx.drawImage(c.face, peekX - side / 2, lineTop - side * 0.82, side, side);
  }
  wallLine(ctx, wallX, lineTop + line / 2, wallW, line, "up");
  if (art?.peekFront) ctx.drawImage(art.peekFront, peekX - APP.peek.center * u, y, APP.peek.width * u, APP.peek.height * u);

  // 요일 줄: 위 선 아래, 후미가 있는 열만 굵게
  const weekTop = lineTop + line + APP.weekPad * u;
  ctx.textAlign = "center";
  c.weekdays?.forEach((name, i) => {
    ctx.fillStyle = i === peekCol ? ColorInk : ColorWallInk;
    ctx.font = font(APP.font * u, i === peekCol ? 700 : 400);
    ctx.fillText(name, wallX + i * col + col / 2, weekTop + ((APP.weekLine - APP.font) / 2) * u);
  });

  // 날 칸: 숫자 아래 가운데에 화면 달력과 같은 우표
  const gridTop = weekTop + APP.weekLine * u + APP.daysPad * u;
  const stampW = APP.stamp.width * u;
  const stampH = APP.stamp.height * u;
  c.days.forEach((day, i) => {
    const slot = c.leadingBlanks + i;
    const cx = wallX + (slot % 7) * col + col / 2;
    const top = gridTop + Math.floor(slot / 7) * (APP.row + APP.rowGap) * u;
    const isToday = day.date === c.today;
    // 날짜 숫자: 지난 날 ink, 다가올 날과 후미가 오기 전 날 흐리게, 오늘은 굵게
    ctx.fillStyle = !isToday && (day.state === "future" || day.state === "before") ? ColorInk3 : ColorInk;
    ctx.font = font(APP.font * u, isToday ? 700 : 500, c.latinFamily);
    ctx.fillText(String(i + 1), cx, top + ((APP.numLine - APP.font) / 2) * u);
    if (isToday) todayBar(ctx, cx, top + (APP.numLine + APP.bar.gap + APP.bar.height / 2) * u, u);
    const face = dayStampFace(day);
    if (face === null) return;
    const x = cx - stampW / 2;
    const sy = top + (APP.numLine + APP.stampGap) * u;
    const image = c.stamps?.[face];
    if (image) {
      ctx.drawImage(image, x, sy, stampW, stampH);
      return;
    }
    // 그림을 못 불렀을 때: 같은 색 면과 흰 사각 점선, 빈 틀은 점선 네모
    if (face === "empty") {
      ctx.strokeStyle = ColorWallFlower;
      ctx.lineWidth = u;
      ctx.setLineDash([2 * u, 1.5 * u]);
      ctx.strokeRect(x + u / 2, sy + u / 2, stampW - u, stampH - u);
      ctx.setLineDash([]);
      return;
    }
    ctx.fillStyle = face === "rest" ? ColorRestStamp : MOOD_COLORS[face];
    ctx.fillRect(x, sy, stampW, stampH);
    ctx.strokeStyle = ColorStampMark;
    ctx.lineWidth = 2 * u;
    ctx.setLineDash([2 * u, 2 * u]);
    ctx.strokeRect(x + u, sy + u, stampW - 2 * u, stampH - 2 * u);
    ctx.setLineDash([]);
  });
  const wallBottom = gridTop + (rows * APP.row + (rows - 1) * APP.rowGap + APP.daysEnd) * u;
  wallLine(ctx, wallX, wallBottom + line / 2, wallW, line, "down");
  // 아래 선 밑 꼬리: 화면처럼 목요일 열부터는 왼쪽으로 돌린다
  if (art?.legs) {
    const legsX = peekX - APP.legs.center * u;
    ctx.save();
    if (peekCol >= TAIL_FLIP_FROM) {
      ctx.translate(peekX, 0);
      ctx.scale(-1, 1);
      ctx.translate(-peekX, 0);
    }
    ctx.drawImage(art.legs, legsX, wallBottom + line, APP.legs.width * u, APP.legs.height * u);
    ctx.restore();
  }
  const calendarEnd = wallBottom + line + APP.padBottom * u;

  // 후미의 한 줄과 서명: 담장과 바닥 사이 가운데에 손글씨로
  const cheerSize = fitted(c.cheer, L.cheer, c.handFamily);
  const cheer = cheerSize ?? Math.round(L.cheer * S * TITLE_SCALES.at(-1)!);
  const sign = L.sign * S;
  const block = cheer * 1.2 + 6 * S + sign * 1.2;
  const msgTop = calendarEnd + (footTop - calendarEnd - block) / 2;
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
  const fits = titleSize !== undefined && cheerSize !== undefined && msgTop >= calendarEnd;
  return { fits };
}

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

/** 오늘 숫자 아래 막대: 화면 달력처럼 끝이 둥글고 3도 기운 짧은 갈색 막대(16×2.8). y는 막대 가운데, u는 화면 1px의 카드 픽셀 */
function todayBar(ctx: CanvasRenderingContext2D, cx: number, y: number, u: number) {
  const width = APP.bar.width * u;
  const weight = APP.bar.height * u;
  const lift = (width / 2) * Math.sin((3 * Math.PI) / 180);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - width / 2 + weight / 2, y + lift);
  ctx.lineTo(cx + width / 2 - weight / 2, y - lift);
  ctx.strokeStyle = ColorBrown;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}
