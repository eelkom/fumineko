import type { Messages } from "@fumineko/i18n";
import { useMessages } from "next-intl";
import { useMemo } from "react";

export type PromptId = keyof Messages["prompts"];

/**
 * 질문 목록. 문구 패키지가 정본이고 키 순서는 언어마다 같다(문구 패키지 테스트).
 * 세 언어 문구 전체를 브라우저에 싣지 않도록, 서버가 넘긴 지금 언어의 문구에서 키를 읽는다.
 */
export function usePromptIds(): PromptId[] {
  const prompts = (useMessages() as unknown as Messages).prompts;
  return useMemo(() => Object.keys(prompts) as PromptId[], [prompts]);
}

/** "한 단어만" 뒤에 무작위로 더 보이는 질문 수 */
export const PROMPT_COUNT = 3;
/** 늘 맨 앞에 오는 가장 가벼운 질문 */
export const FIRST_PROMPT = "oneWord" satisfies PromptId;
/** 기분이 낮은 날(힘들어, 별로야)에는 긍정을 요구하지 않는 이 질문들만 보인다 */
export const LOW_MOOD_PROMPTS = ["oneWord", "weather", "body"] as const satisfies readonly PromptId[];

/** 기분이 좋은 날 무작위로 고를 질문. 늘 앞에 오는 질문과 낮은 기분 전용 질문은 뺀다 */
export const otherPrompts = (ids: readonly PromptId[]): PromptId[] =>
  ids.filter((id) => !(LOW_MOOD_PROMPTS as readonly PromptId[]).includes(id));
/** 질문과 한 줄 사이 */
export const PROMPT_SEPARATOR = ": ";
/** 예전에 저장된 한 줄의 질문 구분자(가운뎃점). 고칠 때 이것으로 시작한 질문도 바꾼다 */
const LEGACY_SEPARATORS = [" \u00b7 "];

/** 질문 하나가 한 줄 맨 앞에 붙었을 때의 모양들. 지금 구분자가 먼저다 */
const headsOf = (prompt: string) => [PROMPT_SEPARATOR, ...LEGACY_SEPARATORS].map((sep) => prompt + sep);

/** 질문 count개를 무작위로 고른다. 직전에 보인 것은 되도록 빼서 "다른 질문 보기"가 새 질문을 보이게 한다 */
export function pickPrompts(
  ids: readonly PromptId[],
  random: () => number,
  count = PROMPT_COUNT,
  shown: readonly PromptId[] = [],
): PromptId[] {
  const fresh = ids.filter((id) => !shown.includes(id));
  const pool = fresh.length >= count ? fresh : [...ids];
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled.slice(0, count);
}

/**
 * 질문으로 한 줄을 시작한다. 이미 다른 질문(known)으로 시작했으면 그 머리를 새 질문으로 바꿔 질문이 쌓이지 않게 하고,
 * 길이 제한을 지킨다.
 */
export function applyPrompt(note: string, prompt: string, max: number, known: readonly string[] = []): string {
  const head = [prompt, ...known].flatMap(headsOf).find((h) => note.startsWith(h));
  const body = head === undefined ? note : note.slice(head.length);
  return (prompt + PROMPT_SEPARATOR + body).slice(0, max);
}
