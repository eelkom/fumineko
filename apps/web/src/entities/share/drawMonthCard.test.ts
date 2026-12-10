import { PET_NAME_MAX, SHARE_SIZES, type DayCell } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { ColorBrown, ColorMood4, ColorRestStamp } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";
import { drawMonthCard, type MonthCardContent } from "./drawMonthCard";

/** 그린 글과 칠한 색을 기록하는 가짜 캔버스. 글자 폭은 넉넉하게(한글과 가나, 한자는 글자 크기만큼, 라틴 문자는 0.62배) 잰다 */
function fakeContext() {
  const texts: string[] = [];
  const fills: { color: string; rect: number[] }[] = [];
  const images: number[][] = [];
  const drawn: unknown[] = [];
  const flips: number[] = [];
  const strokes: { cap: string; width: number; color: string }[] = [];
  let size = 10;
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    letterSpacing: "0px",
    textAlign: "",
    textBaseline: "",
    set font(value: string) {
      size = Number(value.match(/(\d+)px/)?.[1] ?? 10);
    },
    get font() {
      return `${size}px`;
    },
    fillRect(...rect: number[]) {
      fills.push({ color: this.fillStyle, rect });
    },
    strokeRect: () => {},
    setLineDash: () => {},
    lineCap: "butt",
    saved: [] as { cap: string; width: number; color: string }[],
    save() {
      this.saved.push({ cap: this.lineCap, width: this.lineWidth, color: this.strokeStyle });
    },
    restore() {
      const last = this.saved.pop()!;
      this.lineCap = last.cap;
      this.lineWidth = last.width;
      this.strokeStyle = last.color;
    },
    beginPath: () => {},
    moveTo: () => {},
    bezierCurveTo: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke() {
      strokes.push({ cap: this.lineCap, width: this.lineWidth, color: this.strokeStyle });
    },
    drawImage: (img: unknown, x: number, y: number, w: number) => {
      drawn.push(img);
      images.push([x, y, w]);
    },
    lineTo: () => {},
    translate: () => {},
    scale: (x: number) => flips.push(x),
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({ width: Array.from(text).reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.62 : 1) * size, 0) }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, fills, images, strokes, drawn, flips };
}

// 2026년 11월: 1일이 일요일, 30일. 1일 좋아, 2일 쉬는 날, 3일부터는 오지 않은 날
const days: DayCell[] = Array.from({ length: 30 }, (_, i) => {
  const date = `2026-11-${String(i + 1).padStart(2, "0")}`;
  if (i === 0) return { date, state: "recorded", mood: 4 };
  if (i === 1) return { date, state: "rested" };
  return { date, state: "future" };
});
const base: MonthCardContent = {
  ratio: "story",
  eyebrow: "NOVEMBER 2026",
  title: "11월의 후미",
  summary: "편지 1통을 맡겼어요.",
  leadingBlanks: 0,
  days,
  cheer: "11월도 수고했어.",
  sign: "후미가",
  wordmark: "FUMINEKO",
  fontFamily: "sans-serif",
  latinFamily: "sans-serif",
  handFamily: "sans-serif",
};

describe("AC-2 AC-4 월간 카드", () => {
  it.each(["story", "feed"] as const)("AC-4 %s 비율 크기로 그린다", (ratio) => {
    const { ctx, fills } = fakeContext();
    drawMonthCard(ctx, { ...base, ratio });
    expect(fills[0]!.rect).toEqual([0, 0, SHARE_SIZES[ratio].width, SHARE_SIZES[ratio].height]);
  });

  it("AC-2 머리 세 줄, 날짜 숫자, 후미의 한 줄과 서명, 워드마크를 그리고 쪽지는 넣지 않는다. 기록한 날은 기분 색, 쉬는 날은 쉰 날 색이다", () => {
    const { ctx, texts, fills } = fakeContext();
    drawMonthCard(ctx, base);
    const dayNumbers = Array.from({ length: 30 }, (_, i) => String(i + 1));
    expect(texts).toEqual(["NOVEMBER 2026", "11월의 후미", "편지 1통을 맡겼어요.", ...dayNumbers, "11월도 수고했어.", "후미가", "FUMINEKO"]);
    expect(fills.filter((f) => f.color === ColorMood4)).toHaveLength(1);
    expect(fills.filter((f) => f.color === ColorRestStamp)).toHaveLength(1);
  });

  it("AC-2 후미 얼굴은 그달 마지막으로 지난 날의 요일 열 위 담장 너머로 내밀고, 바닥에도 얼굴을 둔다", () => {
    const { ctx, images } = fakeContext();
    drawMonthCard(ctx, { ...base, face: {} as CanvasImageSource });
    expect(images).toHaveLength(2);
    // 11월 2일(월요일, 둘째 열)이 마지막으로 지난 날이다. 담장 폭 900을 7로 나눈 둘째 열 가운데
    const [x, , side] = images[0]!;
    const wallX = (SHARE_SIZES.story.width - 300 * 3) / 2;
    expect(x! + side! / 2).toBeCloseTo(wallX + (900 / 7) * 1.5);
  });
});

describe("AC-6 화면 달력과 같은 우표와 양식", () => {
  const stamps = { 4: { name: "좋아" }, rest: { name: "달" }, empty: { name: "빈 틀" } } as unknown as MonthCardContent["stamps"];

  it("AC-6 기록한 날은 기분 우표, 쉰 날은 달 우표, 다가올 날은 빈 우표 틀 그림을 칸에 그리고 색 면으로 대신 칠하지 않는다", () => {
    const { ctx, fills, drawn } = fakeContext();
    drawMonthCard(ctx, { ...base, stamps });
    expect(drawn).toEqual([stamps![4], stamps!.rest, ...Array(28).fill(stamps!.empty)]);
    expect(fills.filter((f) => f.color === ColorMood4 || f.color === ColorRestStamp)).toHaveLength(0);
  });

  it("AC-6 후미가 오기 전 날은 우표 없이 숫자만 있다", () => {
    const { ctx, texts, drawn } = fakeContext();
    const before = days.map((d, i): DayCell => (i < 5 ? { date: d.date, state: "before" } : d));
    drawMonthCard(ctx, { ...base, days: before, stamps });
    expect(drawn).toHaveLength(25);
    expect(texts).toContain("1");
  });

  it("AC-6 오늘 칸은 숫자 아래에 끝이 둥근 짧은 갈색 막대를 둔다", () => {
    const { ctx, strokes } = fakeContext();
    drawMonthCard(ctx, { ...base, stamps, today: "2026-11-02" });
    const u = 900 / 322;
    const bars = strokes.filter((s) => s.cap === "round" && Math.abs(s.width - 2 * u) > 0.01);
    expect(bars).toHaveLength(1);
    expect(bars[0]!.width).toBeCloseTo(2.8 * u);
    expect(bars[0]!.color).toBe(ColorBrown);
  });
});

describe("AC-4 AC-6 담장 선과 후미 그림", () => {
  it.each(["story", "feed"] as const)("AC-4 %s 위아래 담장 선은 끝이 둥근 갈색 선이고 굵기는 화면 담장 선(2)을 카드 폭에 맞춘 것이다. 곧은 막대로 칠하지 않는다", (ratio) => {
    const { ctx, fills, strokes } = fakeContext();
    drawMonthCard(ctx, { ...base, ratio });
    const u = ({ story: 300, feed: 200 } as const)[ratio] * 3 / 322;
    expect(strokes.filter((s) => s.cap === "round")).toEqual([
      { cap: "round", width: 2 * u, color: ColorBrown },
      { cap: "round", width: 2 * u, color: ColorBrown },
    ]);
    expect(fills.filter((f) => f.color === ColorBrown)).toHaveLength(0);
  });

  it("AC-6 화면 달력의 머리, 앞발, 꼬리 그림을 후미가 있는 열 가운데에 그린다", () => {
    const art = { peekBack: { name: "머리" }, peekFront: { name: "앞발" }, legs: { name: "꼬리" } } as unknown as MonthCardContent["art"];
    const { ctx, drawn, images } = fakeContext();
    drawMonthCard(ctx, { ...base, art });
    expect(drawn).toEqual([art!.peekBack, art!.peekFront, art!.legs]);
    const u = 900 / 322;
    // 11월 2일(월요일, 둘째 열)이 마지막으로 지난 날이다
    const peekX = (SHARE_SIZES.story.width - 900) / 2 + (900 / 7) * 1.5;
    expect(images[0]![0]! + 33.8 * u).toBeCloseTo(peekX);
    expect(images[2]![0]! + 32.55 * u).toBeCloseTo(peekX);
  });

  it("AC-6 마지막으로 지난 날이 목요일 열이면 꼬리를 왼쪽으로 돌린다", () => {
    const art = { peekBack: {}, peekFront: {}, legs: {} } as unknown as MonthCardContent["art"];
    const thursday = days.map((d, i): DayCell => (i === 4 ? { date: d.date, state: "rested" } : d));
    const flipped = fakeContext();
    drawMonthCard(flipped.ctx, { ...base, days: thursday, art });
    expect(flipped.flips).toEqual([-1]);
    const plain = fakeContext();
    drawMonthCard(plain.ctx, { ...base, art });
    expect(plain.flips).toEqual([]);
  });
});

describe("AC-4 6줄 달력과 가장 긴 이름도 카드 안에 든다", () => {
  // 1일이 토요일인 31일 달은 6줄이다
  const sixRows = { leadingBlanks: 6, days: Array.from({ length: 31 }, (_, i): DayCell => ({ date: `2026-08-${String(i + 1).padStart(2, "0")}`, state: "rested" })) };

  it.each(LOCALES)("AC-4 %s 6줄 달력과 후미의 한 줄이 두 비율 모두 든다", (locale) => {
    const cheer = messages[locale].monthShare.cheer.replace("{month}", ({ en: "September", ja: "9月", ko: "9월" } as const)[locale]);
    for (const ratio of ["story", "feed"] as const) {
      const { ctx } = fakeContext();
      expect(drawMonthCard(ctx, { ...base, ...sixRows, ratio, cheer }), `${locale} ${ratio}`).toEqual({ fits: true });
    }
  });

  it("AC-4 지어 준 이름이 가장 길어도(10자) 제목이 폭 안에 들도록 줄인다", () => {
    const { ctx } = fakeContext();
    expect(drawMonthCard(ctx, { ...base, title: `11월의 ${"가".repeat(PET_NAME_MAX)}` }).fits).toBe(true);
    const fixed = fakeContext();
    expect(drawMonthCard(fixed.ctx, { ...base, title: "가".repeat(60) }).fits).toBe(false);
  });
});
