import { fitNoteText, NOTE_MAX, NOTE_POOLS, SHARE_SIZES, wrapText } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { describe, expect, it } from "vitest";
import { cardSize, drawNoteCard, LINE_TEXT, primaryFontFamily, type NoteCardContent } from "./drawNoteCard";

describe("AC-3 글꼴 목록에서 언어 글꼴만 꺼낸다", () => {
  it.each([
    ["'Noto Sans KR', 'Noto Sans KR Fallback'", "'Noto Sans KR'"],
    ['"Noto Sans JP", "Noto Sans JP Fallback"', '"Noto Sans JP"'],
    ["Inter Tight, Inter Tight Fallback", "Inter Tight"],
    ["  'Noto Sans KR'  ", "'Noto Sans KR'"],
    ["'Weird, Name', sans-serif", "'Weird, Name'"],
  ])("AC-3 %s에서 %s를 꺼낸다", (families, primary) => {
    expect(primaryFontFamily(families)).toBe(primary);
  });

  it("AC-3 값이 비면 sans-serif", () => {
    expect(primaryFontFamily("")).toBe("sans-serif");
    expect(primaryFontFamily("   ")).toBe("sans-serif");
  });
});

/** 그린 글만 기록하는 가짜 캔버스. 글자 폭은 넉넉하게(한글과 가나, 한자는 글자 크기만큼, 라틴 문자는 0.62배) 잰다 */
function fakeContext() {
  const texts: string[] = [];
  const fills: number[][] = [];
  let size = 10;
  const ctx = {
    canvas: { width: 0, height: 0 },
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    set font(value: string) {
      size = Number(value.match(/(\d+)px/)?.[1] ?? 10);
    },
    get font() {
      return `${size}px`;
    },
    fillRect: (...r: number[]) => fills.push(r),
    drawImage: () => {},
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({ width: wide(text, size) }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, fills };
}
const wide = (text: string, size: number) => Array.from(text).reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.62 : 1) * size, 0);

const base: NoteCardContent = { ratio: "story", date: "11월 26일", note: "오늘도 수고했어.", from: "후미의 쪽지", appName: "후미냥이", fontFamily: "sans-serif" };

describe("AC-1 쪽지 카드", () => {
  it.each(["story", "feed"] as const)("AC-1 %s 비율 크기로 그린다", (ratio) => {
    const { ctx, fills } = fakeContext();
    drawNoteCard(ctx, { ...base, ratio });
    expect(cardSize(ratio)).toEqual(SHARE_SIZES[ratio]);
    expect(fills[0]).toEqual([0, 0, SHARE_SIZES[ratio].width, SHARE_SIZES[ratio].height]);
  });

  it("AC-1 날짜, 쪽지, 캐릭터와 앱 이름 줄을 그리고, 한 줄과 기분은 켤 때만 넣는다", () => {
    const off = fakeContext();
    drawNoteCard(off.ctx, base);
    expect(off.texts).toEqual(["11월 26일", "오늘도 수고했어.", "후미의 쪽지", "후미냥이"]);
    const on = fakeContext();
    drawNoteCard(on.ctx, { ...base, line: "산책했다", mood: { label: "좋아", color: "#f3cd6a" } });
    expect(on.texts).toContain("산책했다");
    expect(on.texts).toContain("좋아");
  });
});

describe("AC-1 켠 한 줄은 잘리지 않는다", () => {
  it("AC-1 가장 긴 한 줄(80자)도 카드에 다 들어간다", () => {
    const line = "가".repeat(NOTE_MAX);
    expect(wrapText(line, LINE_TEXT.fontSize, SHARE_SIZES.feed.width * LINE_TEXT.widthRatio, wide).length).toBeLessThanOrEqual(LINE_TEXT.maxLines);
    const { ctx, texts } = fakeContext();
    drawNoteCard(ctx, { ...base, line });
    expect(texts.join("")).toContain(line);
  });
});

describe("AC-3 가장 긴 쪽지도 카드 안에 든다", () => {
  it.each(LOCALES)("AC-3 %s의 모든 쪽지가 두 비율 모두 줄 수 상한 안에 든다", (locale) => {
    for (const id of [...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]) {
      const text = messages[locale].note.items[id];
      for (const ratio of ["story", "feed"] as const) expect(fitNoteText(text, SHARE_SIZES[ratio].width, wide).fits, `${locale} ${id}`).toBe(true);
    }
  });
});
