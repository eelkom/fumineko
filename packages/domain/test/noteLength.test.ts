import { describe, expect, it } from "vitest";
import { clampNote, createEntry, entrySchema, noteInputMax, noteLength, NOTE_MAX } from "../src";
import { fixedDeps } from "./fixtures";

describe("AC-1 한 줄 글자 수", () => {
  it("AC-1 한국어와 일본어는 30자, 영어는 60자까지 쓴다", () => {
    expect(noteInputMax("ko")).toBe(30);
    expect(noteInputMax("ja")).toBe(30);
    expect(noteInputMax("en")).toBe(60);
    // 지역이 붙은 영어 화면도 영어 한도다
    expect(noteInputMax("en-GB")).toBe(60);
  });

  it("AC-1 글자는 코드 포인트로 센다(이모지 하나는 한 글자)", () => {
    expect(noteLength("볕이 좋아서")).toBe(6);
    expect(noteLength("😀😀")).toBe(2);
  });

  it("AC-1 한도를 넘는 입력은 한도까지만 남기고 이모지를 반으로 자르지 않는다", () => {
    expect(clampNote("가".repeat(31), 30)).toBe("가".repeat(30));
    expect(clampNote("😀".repeat(31), 30)).toBe("😀".repeat(30));
    expect(clampNote("짧아", 30)).toBe("짧아");
  });

  it("AC-1 이미 한도보다 긴 옛 한 줄은 고칠 때 그 길이까지 그대로 둔다", () => {
    const old = "가".repeat(80);
    expect(noteInputMax("ko", old)).toBe(80);
    expect(clampNote(old, noteInputMax("ko", old))).toBe(old);
    expect(noteInputMax("ko", "짧아")).toBe(30);
  });

  it("AC-1 저장 한도는 그대로라 80자 옛 기록이 검사를 통과하고 다시 저장해도 잘리지 않는다", () => {
    const { deps } = fixedDeps(new Date(2026, 11, 10, 9));
    const e = createEntry(deps, { mood: 3, note: "가".repeat(NOTE_MAX) });
    expect(e.note).toHaveLength(80);
    expect(entrySchema.parse(e).note).toHaveLength(80);
  });
});
