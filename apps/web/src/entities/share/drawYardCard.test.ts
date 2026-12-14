import { ColorBrown, ColorCream, ColorInk3, ColorMood4, ColorRestStamp, ColorStage } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";
import { drawYardCard, fitYardMessage, type YardCardContent } from "./drawYardCard";

/** 칠한 상자, 그린 그림, 쓴 글(자리와 크기), 회전을 적는 가짜 캔버스. 글자 폭은 글자 수에 글자 크기를 곱해 잰다 */
function fakeContext() {
  const fills: { color: string; rect: number[] }[] = [];
  const strokes: { color: string; rect: number[]; dash: number[] }[] = [];
  const images: { image: unknown; rect: number[] }[] = [];
  const texts: { text: string; x: number; y: number; size: number; color: string; align: string }[] = [];
  const arcs: number[][] = [];
  const turns: number[] = [];
  const moves: number[][] = [];
  let size = 10;
  let dash: number[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "",
    textBaseline: "",
    set font(value: string) {
      size = Number(value.match(/([\d.]+)px/)?.[1] ?? 10);
    },
    get font() {
      return `${size}px`;
    },
    fillRect(...rect: number[]) {
      fills.push({ color: this.fillStyle, rect });
    },
    strokeRect(...rect: number[]) {
      strokes.push({ color: this.strokeStyle, rect, dash });
    },
    setLineDash: (value: number[]) => {
      dash = value;
    },
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    arc: (...a: number[]) => arcs.push(a),
    stroke: () => {},
    moveTo: (...a: number[]) => moves.push(a),
    bezierCurveTo: () => {},
    translate: (...a: number[]) => moves.push(["translate" as never, ...a]),
    rotate: (angle: number) => turns.push(angle),
    drawImage: (image: unknown, ...rect: number[]) => images.push({ image, rect }),
    measureText: (text: string) => ({ width: Array.from(text).length * size }),
    fillText(text: string, x: number, y: number) {
      texts.push({ text, x, y, size, color: this.fillStyle, align: this.textAlign });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, fills, strokes, images, texts, arcs, turns, moves };
}

const stage = { name: "stage" } as unknown as CanvasImageSource;
const face = { name: "face" } as unknown as CanvasImageSource;
const content = (over: Partial<YardCardContent> = {}): YardCardContent => ({
  ratio: "story",
  stage,
  face,
  stampColor: ColorMood4,
  postmark: { office: "후미 우체국", date: "2026.12.14" },
  message: "포테가 놀러 와서 하루가 짧았다.",
  title: "후미네 마당",
  appName: "후미냥",
  fontFamily: "Noto",
  handFamily: "Gaegu",
  ...over,
});
const draw = (over?: Partial<YardCardContent>) => {
  const made = fakeContext();
  const result = drawYardCard(made.ctx, content(over));
  return { ...made, result };
};

describe("마당 찍기 카드", () => {
  it("AC-2 스토리는 1080x1920 크림 바탕에 Figma 252:12171 자리의 3배로 무대와 마당 그림을 그린다", () => {
    const { fills, strokes, images } = draw();
    expect(fills[0]).toEqual({ color: ColorCream, rect: [0, 0, 1080, 1920] });
    expect(fills[1]).toEqual({ color: ColorStage, rect: [60, 120, 960, 990] });
    expect(images[0]).toEqual({ image: stage, rect: [60, 120, 960, expect.closeTo(951.6, 1)] });
    expect(strokes[0]).toMatchObject({ color: ColorBrown, rect: [61.5, 121.5, 957, 987] });
  });

  it("AC-2 피드는 1080x1440이고 270 높이 무대에 그림의 위 40을 잘라 보인다(Figma 252:12310)", () => {
    const { fills, images, texts } = draw({ ratio: "feed" });
    expect(fills[0]?.rect).toEqual([0, 0, 1080, 1440]);
    expect(fills[1]?.rect).toEqual([60, 60, 960, 810]);
    expect(images[0]?.rect).toEqual([60, -60, 960, expect.closeTo(951.6, 1)]);
    expect(texts.find((t) => t.text === "후미네 마당")).toMatchObject({ x: 60, y: 1296, size: 48 });
  });

  it("AC-2 우표는 -4도 기울어 무대 오른쪽 위에 걸치고, 안쪽 칸은 기분 색 바탕에 얼굴, 아래에 앱 이름이다", () => {
    const { fills, strokes, images, texts, turns, moves } = draw();
    expect(turns).toEqual([(-4 * Math.PI) / 180]);
    expect(moves).toContainEqual(["translate", expect.closeTo(914.4, 1), expect.closeTo(182.4, 1)]);
    expect(strokes[1]).toMatchObject({ color: ColorRestStamp, dash: [6, 6] });
    expect(fills).toContainEqual({ color: ColorMood4, rect: [15, 15, 132, 120] });
    expect(images[1]?.image).toBe(face);
    expect(texts.find((t) => t.text === "후미냥" && t.align === "center")).toMatchObject({ x: 81, y: 156, size: 21 });
  });

  it("AC-2 기분이 없으면 우표 안쪽 칸은 흰색이다", () => {
    const { fills } = draw({ stampColor: undefined });
    expect(fills).toContainEqual({ color: ColorStage, rect: [15, 15, 132, 120] });
  });

  it("AC-2 소인은 무대 왼쪽 아래 모서리에 걸친 원 안에 우체국과 날짜를 쓰고 오른쪽에 물결 세 줄을 긋는다", () => {
    const { arcs, texts, moves } = draw();
    expect(arcs[0]?.slice(0, 2)).toEqual([192, 1116]);
    expect(texts.find((t) => t.text === "후미 우체국")).toMatchObject({ x: 192, y: 1089, size: 24 });
    expect(texts.find((t) => t.text === "2026.12.14")).toMatchObject({ x: 192, y: 1134, size: 30 });
    expect(moves.filter((m) => m[0] === 318)).toEqual([
      [318, 1092],
      [318, 1119],
      [318, 1146],
    ]);
  });

  it("AC-2 메시지는 가운데 손글씨로 두 줄까지, 아래 왼쪽에 마당 이름과 앱 이름을 쓴다", () => {
    const { texts, result } = draw({ message: "가나다라마바사아자차카타파하" });
    const lines = texts.filter((t) => t.size === 78);
    expect(lines.map((t) => t.text).join("")).toBe("가나다라마바사아자차카타파하");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ x: 540, y: 1344 });
    expect(lines[1]).toMatchObject({ x: 540, y: 1452 });
    expect(texts.find((t) => t.text === "후미네 마당")).toMatchObject({ x: 60, y: 1740, size: 48, align: "left" });
    expect(texts.filter((t) => t.text === "후미냥").at(-1)).toMatchObject({ x: 60, y: 1812, size: 30, color: ColorInk3 });
    expect(result.fits).toBe(true);
  });

  it("AC-3 메시지를 비우면 메시지 자리를 비운다", () => {
    const { texts } = draw({ message: "" });
    expect(texts.filter((t) => t.size === 78)).toEqual([]);
  });

  it("마당 그림을 받지 못하면 흰 무대만 그린다", () => {
    const { images } = draw({ stage: undefined, face: undefined });
    expect(images).toEqual([]);
  });
});

describe("마당 찍기 메시지 맞추기", () => {
  /** 한글과 일본어는 글자 크기만큼, 영어는 절반 폭으로 잰다 */
  const wide = (text: string, size: number) => Array.from(text).length * size;
  const latin = (text: string, size: number) => Array.from(text).length * size * 0.5;

  it("AC-3 짧은 메시지는 Figma 크기(스토리 26, 피드 22) 그대로 쓴다", () => {
    expect(fitYardMessage("12월 14일 월요일", "story", wide)).toMatchObject({ fontSize: 26, fits: true });
    expect(fitYardMessage("12월 14일 월요일", "feed", wide)).toMatchObject({ fontSize: 22, fits: true });
  });

  it("AC-3 한국어와 일본어 30자, 영어 60자를 다 쓰면 글자를 줄여 두 줄 안에 모두 담는다", () => {
    for (const ratio of ["story", "feed"] as const) {
      const ko = fitYardMessage("가".repeat(30), ratio, wide);
      expect(ko.fits).toBe(true);
      expect(ko.lines.join("")).toBe("가".repeat(30));
      expect(ko.lines.length).toBeLessThanOrEqual(2);
      const en = fitYardMessage("Fumi naps by the fence all day ".repeat(2).trim(), ratio, latin);
      expect(en.fits).toBe(true);
      expect(en.lines.join(" ")).toBe("Fumi naps by the fence all day ".repeat(2).trim());
    }
    expect(fitYardMessage("가".repeat(30), "story", wide).fontSize).toBe(18);
  });

  it("가장 작게 줄여도 넘치면 두 줄까지만 쓰고 넘친다고 알린다", () => {
    const fit = fitYardMessage("가".repeat(60), "story", wide);
    expect(fit).toMatchObject({ fontSize: 14, fits: false });
    expect(fit.lines).toHaveLength(2);
  });

  it("빈 메시지는 줄이 없다", () => {
    expect(fitYardMessage("", "story", wide)).toEqual({ fontSize: 26, lines: [], fits: true });
  });
});
