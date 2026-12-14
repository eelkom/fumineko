import { describe, expect, it } from "vitest";
import { clipYardCardMessage, fitNoteText, isNoteId, NOTE_CARD_TEXT, NOTE_POOLS, noteSharePath, SHARE_SIZES, wrapText, yardCardMessageMax, type Measure } from "../src";

/** 넉넉하게 잡은 글자 폭: 한글과 가나, 한자는 글자 크기만큼, 라틴 문자는 0.62배 */
const wide: Measure = (text, size) => Array.from(text).reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.62 : 1) * size, 0);

describe("AC-1 카드 크기", () => {
  it("AC-1 스토리는 9:16(1080x1920), 피드는 3:4(1080x1440)다", () => {
    expect(SHARE_SIZES.story.width / SHARE_SIZES.story.height).toBeCloseTo(9 / 16);
    expect(SHARE_SIZES.feed).toEqual({ width: 1080, height: 1440 });
    expect(SHARE_SIZES.story).toEqual({ width: 1080, height: 1920 });
  });
});

describe("AC-3 쪽지 글 맞추기", () => {
  it("AC-3 한 줄 폭을 넘지 않게 말 단위로, 일본어는 글자 단위로 나눈다", () => {
    const en = wrapText("Good feelings don't shrink when shared.", 60, 600, wide);
    expect(en.length).toBeGreaterThan(1);
    for (const line of en) expect(wide(line, 60)).toBeLessThanOrEqual(600);
    expect(en.join(" ")).toBe("Good feelings don't shrink when shared.");
    const ja = wrapText("きょうのいい気分、いっしょにしまっておくね。", 60, 600, wide);
    expect(ja.join("")).toBe("きょうのいい気分、いっしょにしまっておくね。");
    for (const line of ja) expect(wide(line, 60)).toBeLessThanOrEqual(600);
  });

  it("AC-3 긴 글은 글자를 줄여 줄 수 상한 안에 넣고, 짧은 글은 가장 큰 글자로 쓴다", () => {
    expect(fitNoteText("곁에 있을게.", SHARE_SIZES.feed.width, wide).fontSize).toBe(NOTE_CARD_TEXT.fontSizes[0]);
    const long = fitNoteText("가".repeat(60), SHARE_SIZES.feed.width, wide);
    expect(long.fits).toBe(true);
    expect(long.lines.length).toBeLessThanOrEqual(NOTE_CARD_TEXT.maxLines);
    expect(fitNoteText("가".repeat(400), SHARE_SIZES.feed.width, wide).fits).toBe(false);
  });
});

describe("AC-4 공유 링크", () => {
  it("AC-4 경로는 언어와 쪽지 id뿐이다", () => {
    for (const id of [...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]) {
      const path = noteSharePath("ko", id);
      expect(path).toMatch(/^\/(ko|en|ja)\/n\/[cj]\d{2}$/);
      expect(path).not.toMatch(/[?#]/);
    }
  });

  it("AC-4 쪽지 풀에 없는 id는 링크로 받지 않는다", () => {
    expect(isNoteId("c01")).toBe(true);
    expect(isNoteId("2026-11-26")).toBe(false);
  });
});

describe("마당 찍기 카드 메시지", () => {
  it("AC-3 한국어와 일본어는 30자, 영어는 60자까지 쓴다", () => {
    expect(yardCardMessageMax("ko")).toBe(30);
    expect(yardCardMessageMax("ja")).toBe(30);
    expect(yardCardMessageMax("en")).toBe(60);
  });

  it("AC-3 넘친 메시지는 글자(이모지 포함) 단위로 자른다", () => {
    expect(clipYardCardMessage("가".repeat(31), "ko")).toBe("가".repeat(30));
    expect(clipYardCardMessage(`${"a".repeat(59)}😺b`, "en")).toBe(`${"a".repeat(59)}😺`);
    expect(clipYardCardMessage("짧은 말", "ja")).toBe("짧은 말");
  });
});
