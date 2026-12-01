import { ALL_NOTE_IDS, NOTE_MAX, SHARE_SIZES } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { ColorCream, ColorRest } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";
import { paperRecolor } from "./cardCanvas";
import { cardSize, drawNoteCard, pictureRect, postmarkDate, primaryFontFamily, type NoteCardContent } from "./drawNoteCard";

describe("글꼴 목록에서 언어 글꼴만 꺼낸다", () => {
  it.each([
    ["'Noto Sans KR', 'Noto Sans KR Fallback'", "'Noto Sans KR'"],
    ['"Noto Sans JP", "Noto Sans JP Fallback"', '"Noto Sans JP"'],
    ["Inter Tight, Inter Tight Fallback", "Inter Tight"],
    ["  'Noto Sans KR'  ", "'Noto Sans KR'"],
    ["'Weird, Name', sans-serif", "'Weird, Name'"],
  ])("%s에서 %s를 꺼낸다", (families, primary) => {
    expect(primaryFontFamily(families)).toBe(primary);
  });

  it("값이 비면 sans-serif", () => {
    expect(primaryFontFamily("")).toBe("sans-serif");
    expect(primaryFontFamily("   ")).toBe("sans-serif");
  });
});

interface Call {
  text: string;
  font: string;
}
/** 그린 글, 채운 사각형과 그 색, 그린 그림을 기록하는 가짜 캔버스. 글자 폭은 넉넉하게(한글과 가나, 한자는 글자 크기만큼, 라틴 문자는 0.62배) 잰다 */
function fakeContext() {
  const texts: Call[] = [];
  const fills: { rect: number[]; color: string }[] = [];
  const images: number[][] = [];
  let font = "10px x";
  const size = () => Number(font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 10);
  const noop = () => {};
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: "",
    textBaseline: "",
    set font(value: string) {
      font = value;
    },
    get font() {
      return font;
    },
    fillRect(...rect: number[]) {
      fills.push({ rect, color: String(this.fillStyle) });
    },
    drawImage: (_: unknown, ...r: number[]) => images.push(r),
    fillText: (text: string) => texts.push({ text, font }),
    measureText: (text: string) => ({ width: wide(text, size()) }),
    save: noop,
    restore: noop,
    beginPath: noop,
    rect: noop,
    clip: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    strokeRect: noop,
    lineTo: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, fills, images };
}
const wide = (text: string, size: number) => Array.from(text).reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.62 : 1) * size, 0);

const base: NoteCardContent = {
  ratio: "story",
  note: "오늘도 수고했어.",
  from: "후미의 쪽지",
  appName: "후미냥이",
  postmark: { office: "후미 우체국", date: "2026.11.28" },
  fontFamily: "UiFont",
  handFamily: "HandFont",
};
const fakeImage = {} as CanvasImageSource;

describe("받은 답장 엽서", () => {
  it.each(["story", "feed"] as const)("AC-4 %s 비율 크기로, 바깥 액자 없이 엽서 종이가 카드 전체다", (ratio) => {
    const { ctx, fills } = fakeContext();
    drawNoteCard(ctx, { ...base, ratio });
    expect(cardSize(ratio)).toEqual(SHARE_SIZES[ratio]);
    expect(fills[0]).toEqual({ rect: [0, 0, SHARE_SIZES[ratio].width, SHARE_SIZES[ratio].height], color: ColorCream });
  });

  it("AC-3 AC-2 소인에 후미 우체국과 날짜가 있고, 길이 숫자는 없다", () => {
    const { ctx, texts } = fakeContext();
    drawNoteCard(ctx, base);
    expect(texts.map((t) => t.text)).toEqual(["후미냥이", "후미 우체국", "2026.11.28", "오늘도 수고했어.", "후미의 쪽지", "후미냥이"]);
    expect(texts.some((t) => /\d+\s*(cm|m)\b/.test(t.text))).toBe(false);
  });

  it("AC-6 후미의 말(답장, 서명)만 손글씨이고 소인, 앱 이름, 한 줄은 화면 글꼴이다", () => {
    const { ctx, texts } = fakeContext();
    drawNoteCard(ctx, { ...base, line: "산책했다" });
    const fontOf = (text: string) => texts.find((t) => t.text === text)!.font;
    expect(fontOf("오늘도 수고했어.")).toContain("HandFont");
    expect(fontOf("후미의 쪽지")).toContain("HandFont");
    for (const ui of ["후미 우체국", "2026.11.28", "후미냥이", "산책했다"]) expect(fontOf(ui)).toContain("UiFont");
  });

  it("AC-2 기분을 끄면 우표 바탕이 종이색, 켜면 기분 색이다", () => {
    const off = fakeContext();
    drawNoteCard(off.ctx, base);
    expect(off.fills.map((f) => f.color)).toContain(ColorRest);
    const on = fakeContext();
    drawNoteCard(on.ctx, { ...base, moodColor: "#f3cd6a" });
    expect(on.fills.map((f) => f.color)).toContain("#f3cd6a");
    expect(on.fills.map((f) => f.color)).not.toContain(ColorRest);
  });

  it("AC-2 기분을 끄면 마디와 봉인의 색(기분 다섯, 집중, 선물 우표)을 종이색으로 바꾸고, 켜면 그대로 둔다", () => {
    const off = paperRecolor(false, "#paper");
    for (const name of ["--color-mood-1", "--color-mood-5", "--color-focus", "--color-gift"]) expect(off(name)).toBe("#paper");
    for (const name of ["--color-collar", "--color-rest", "--color-brown"]) expect(off(name)).toBeUndefined();
    expect(paperRecolor(true, "#paper")("--color-mood-4")).toBeUndefined();
  });

  it("AC-3 소인 날짜는 언어와 상관없이 YYYY.MM.DD다", () => {
    expect(postmarkDate("2026-11-28")).toBe("2026.11.28");
    expect(postmarkDate("2027-01-05")).toBe("2027.01.05");
  });

  // 오늘 무대(그림 폭 420)에서 캐릭터는 1배이고 머리는 오른쪽 끝에서 68 안쪽 우체통 옆이다(Today.module.css .stage, 확정 시안 1~3)
  it("AC-1 허리가 그림 면보다 길어도 줄이지 않고, 머리를 오른쪽에 둔 채 꼬리 쪽이 그림 면 왼쪽 밖으로 나간다", () => {
    const { ctx, images } = fakeContext();
    const pic = pictureRect("story");
    const k = pic.width / 420;
    drawNoteCard(ctx, { ...base, alley: fakeImage, pet: { image: fakeImage, width: 1400, height: 130 } });
    const [x, , w, h] = images[1]!;
    expect(images[0]).toEqual([pic.x, pic.y, pic.width, pic.height]);
    expect(w).toBeCloseTo(1400 * k);
    expect(h).toBeCloseTo(130 * k);
    expect(x).toBeLessThan(pic.x);
    expect(x! + w!).toBeCloseTo(pic.x + pic.width - 68 * k);
  });

  // 오늘 무대처럼 짝꿍은 담장 갓돌(무대 아래에서 72) 위 왼쪽 8에 키 54로 앉는다(Today.module.css .companion, 확정 시안 22, 24)
  it("짝꿍 AC-2 짝꿍이 있으면 그림 면 왼쪽 담장 갓돌 위에 보통 몸으로 앉고, 없으면 그리지 않는다", () => {
    const pic = pictureRect("feed");
    const k = pic.width / 420;
    const without = fakeContext();
    drawNoteCard(without.ctx, { ...base, ratio: "feed", alley: fakeImage, pet: { image: fakeImage, width: 400, height: 130 } });
    expect(without.images).toHaveLength(2);
    const { ctx, images } = fakeContext();
    drawNoteCard(ctx, { ...base, ratio: "feed", alley: fakeImage, pet: { image: fakeImage, width: 400, height: 130 }, companion: { image: fakeImage, width: 150, height: 130 } });
    const [x, y, w, h] = images[2]!;
    expect(x).toBeCloseTo(pic.x + 8 * k);
    expect(h).toBeCloseTo(54 * k);
    expect(w).toBeCloseTo((150 / 130) * 54 * k);
    // 발바닥(그림 y=108)이 갓돌 선에 닿는다
    expect(y! + (108 / 130) * h!).toBeCloseTo(pic.y + pic.height - 72 * k);
  });

  it("한 줄은 켤 때만 들어가고, 가장 긴 한 줄(80자)도 잘리지 않는다", () => {
    const off = fakeContext();
    drawNoteCard(off.ctx, base);
    expect(off.texts.map((t) => t.text)).not.toContain("산책했다");
    const line = "가".repeat(NOTE_MAX);
    const on = fakeContext();
    drawNoteCard(on.ctx, { ...base, line });
    expect(on.texts.map((t) => t.text).join("")).toContain(line);
  });

  it.each(LOCALES)("AC-5 %s의 가장 긴 답장도 두 비율 모두 엽서 안에 든다(한 줄을 켜도)", (locale) => {
    for (const id of ALL_NOTE_IDS) {
      const note = messages[locale].note.items[id];
      for (const ratio of ["story", "feed"] as const) {
        for (const line of [undefined, "가".repeat(NOTE_MAX)]) {
          const { ctx } = fakeContext();
          expect(drawNoteCard(ctx, { ...base, ratio, note, line }).fits, `${locale} ${id} ${ratio} ${line ? "한 줄" : ""}`).toBe(true);
        }
      }
    }
  });
});
