import { ALL_NOTE_IDS, NOTE_MAX, PET_NAME_MAX, SHARE_SIZES, type DayCell } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { ColorMood4, ColorRestStamp } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";
import { drawMonthCard, MONTH_CARD_NOTES, type MonthCardContent } from "./drawMonthCard";

/** 그린 글과 칠한 색을 기록하는 가짜 캔버스. 글자 폭은 넉넉하게(한글과 가나, 한자는 글자 크기만큼, 라틴 문자는 0.62배) 잰다 */
function fakeContext() {
  const texts: string[] = [];
  const fills: { color: string; rect: number[] }[] = [];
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
    drawImage: () => {},
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({ width: Array.from(text).reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.62 : 1) * size, 0) }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, fills };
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
  notes: [{ label: "NOTE 11.01", text: "오늘도 수고했어." }],
  wordmark: "FUMINEKO",
  fontFamily: "sans-serif",
  latinFamily: "sans-serif",
};

describe("AC-2 AC-4 월간 카드", () => {
  it.each(["story", "feed"] as const)("AC-4 %s 비율 크기로 그린다", (ratio) => {
    const { ctx, fills } = fakeContext();
    drawMonthCard(ctx, { ...base, ratio });
    expect(fills[0]!.rect).toEqual([0, 0, SHARE_SIZES[ratio].width, SHARE_SIZES[ratio].height]);
  });

  it("AC-2 머리 세 줄, 간직한 쪽지, 워드마크를 그리고 기록한 날은 기분 색, 쉬는 날은 쉰 날 색으로 칠한다", () => {
    const { ctx, texts, fills } = fakeContext();
    drawMonthCard(ctx, base);
    expect(texts).toEqual(["NOVEMBER 2026", "11월의 후미", "편지 1통을 맡겼어요.", "NOTE 11.01", "오늘도 수고했어.", "FUMINEKO"]);
    expect(fills.filter((f) => f.color === ColorMood4)).toHaveLength(1);
    expect(fills.filter((f) => f.color === ColorRestStamp)).toHaveLength(1);
  });

  it("AC-3 한 줄은 넘겨 줄 때만 그린다", () => {
    const { ctx, texts } = fakeContext();
    drawMonthCard(ctx, { ...base, notes: [{ ...base.notes[0]!, line: "산책했다" }] });
    expect(texts).toContain("산책했다");
  });

  it("AC-2 쪽지가 없으면 달력까지만 그린다", () => {
    const { ctx, texts } = fakeContext();
    drawMonthCard(ctx, { ...base, notes: [] });
    expect(texts).toEqual(["NOVEMBER 2026", "11월의 후미", "편지 1통을 맡겼어요.", "FUMINEKO"]);
  });
});

describe("AC-4 가장 긴 쪽지와 한 줄, 가장 긴 이름도 카드 안에 든다", () => {
  // 1일이 토요일인 31일 달은 6줄이다
  const sixRows = { leadingBlanks: 6, days: Array.from({ length: 31 }, (_, i): DayCell => ({ date: `2026-08-${String(i + 1).padStart(2, "0")}`, state: "rested" })) };

  it.each(LOCALES)("AC-4 %s 가장 긴 쪽지 두 장은 6줄 달력과 함께 정한 장수가 다 든다", (locale) => {
    const items = messages[locale].note.items;
    const longest = [...ALL_NOTE_IDS].map((id) => items[id]).sort((a, b) => b.length - a.length);
    for (const ratio of ["story", "feed"] as const) {
      const notes = longest.slice(0, MONTH_CARD_NOTES[ratio]).map((text) => ({ label: "NOTE 08.31", text }));
      const { ctx } = fakeContext();
      expect(drawMonthCard(ctx, { ...base, ...sixRows, ratio, notes }), `${locale} ${ratio}`).toEqual({ fits: true, notes: MONTH_CARD_NOTES[ratio] });
    }
  });

  it.each(LOCALES)("AC-3 AC-4 %s 80자 한 줄을 켜면 넘치는 스토리는 오래된 쪽지를 빼 한 장으로 맞추고 몇 장 들었는지 알린다", (locale) => {
    const items = messages[locale].note.items;
    const longest = [...ALL_NOTE_IDS].map((id) => items[id]).sort((a, b) => b.length - a.length);
    const notes = longest.slice(0, 2).map((text, i) => ({ label: `NOTE 08.3${i}`, text, line: "가".repeat(NOTE_MAX) }));
    const { ctx, texts } = fakeContext();
    expect(drawMonthCard(ctx, { ...base, ...sixRows, ratio: "story", notes })).toEqual({ fits: true, notes: 1 });
    expect(texts).toContain("NOTE 08.30");
    expect(texts).not.toContain("NOTE 08.31");
  });

  it("AC-4 지어 준 이름이 가장 길어도(10자) 제목이 폭 안에 들도록 줄인다", () => {
    const { ctx } = fakeContext();
    expect(drawMonthCard(ctx, { ...base, title: `11월의 ${"가".repeat(PET_NAME_MAX)}` }).fits).toBe(true);
    const fixed = fakeContext();
    expect(drawMonthCard(fixed.ctx, { ...base, title: "가".repeat(60) }).fits).toBe(false);
  });
});
