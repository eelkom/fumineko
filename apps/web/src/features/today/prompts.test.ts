import { messages } from "@fumineko/i18n";
import { describe, expect, it } from "vitest";
import { applyPrompt, LOW_MOOD_PROMPTS, otherPrompts, pickPrompts, type PromptId } from "./prompts";

const PROMPT_IDS = Object.keys(messages.ko.prompts) as PromptId[];

const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

describe("한 줄 질문", () => {
  it("질문 세 개를 겹치지 않게 고르고, 다른 질문 보기는 방금 본 것을 빼고 고른다", () => {
    const first = pickPrompts(PROMPT_IDS, seq([0.1, 0.7, 0.3, 0.9, 0.5]));
    expect(new Set(first).size).toBe(3);
    const next = pickPrompts(PROMPT_IDS, seq([0.2, 0.8, 0.4]), 3, first);
    expect(next.some((id) => first.includes(id))).toBe(false);
    expect(PROMPT_IDS).toHaveLength(11);
  });

  it("AC-5 무작위로 고르는 질문에는 한 단어만과 낮은 기분 전용 질문이 없고, 낮은 기분 질문에는 긍정을 요구하는 것이 없다", () => {
    expect(otherPrompts(PROMPT_IDS)).not.toContain("oneWord");
    expect(otherPrompts(PROMPT_IDS).some((id) => LOW_MOOD_PROMPTS.includes(id as never))).toBe(false);
    expect(LOW_MOOD_PROMPTS.map((id) => messages.ko.prompts[id])).toEqual(["한 단어만", "오늘 날씨", "지금 몸 상태"]);
  });

  it("남은 질문이 모자라면 전체에서 다시 고른다", () => {
    const shown = PROMPT_IDS.slice(0, 7);
    expect(pickPrompts(PROMPT_IDS, Math.random, 3, shown)).toHaveLength(3);
  });

  it("질문으로 한 줄을 시작하고, 같은 질문을 두 번 눌러도 한 번만 붙고, 80자를 넘지 않는다", () => {
    expect(applyPrompt("", "오늘 본 하늘", 80)).toBe("오늘 본 하늘: ");
    expect(applyPrompt("구름이 많았다", "오늘 본 하늘", 80)).toBe("오늘 본 하늘: 구름이 많았다");
    expect(applyPrompt("오늘 본 하늘: 맑음", "오늘 본 하늘", 80)).toBe("오늘 본 하늘: 맑음");
    expect(applyPrompt("가".repeat(80), "오늘 본 하늘", 80)).toHaveLength(80);
  });

  it("다른 질문을 누르면 질문 머리를 바꿔 질문이 쌓이지 않는다", () => {
    const known = ["오늘 본 하늘", "내일의 나에게"];
    expect(applyPrompt("오늘 본 하늘: 맑음", "내일의 나에게", 80, known)).toBe("내일의 나에게: 맑음");
  });

  it("AC-2 예전 구분자로 저장된 한 줄도 질문을 바꾸고 새 구분자로 붙인다", () => {
    const known = ["오늘 본 하늘", "내일의 나에게"];
    expect(applyPrompt("오늘 본 하늘 \u00b7 맑음", "내일의 나에게", 80, known)).toBe("내일의 나에게: 맑음");
    expect(applyPrompt("오늘 본 하늘 \u00b7 맑음", "오늘 본 하늘", 80, known)).toBe("오늘 본 하늘: 맑음");
  });
});
